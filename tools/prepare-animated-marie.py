"""Extract the dancing Marie sticker from the supplied GIF.

Requires Pillow, NumPy and OpenCV. Install them in a virtual environment, then
run this script from the project root. The original references stay untouched.
"""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "referencias/gata-marie-bailando.gif"
STILL = ROOT / "referencias/gata-marie-bailando-v2.gif"
DEST = ROOT / "assets/characters"
PREVIEW = ROOT / "tests"


def read_frames(path):
    with Image.open(path) as image:
        frames, durations = [], []
        for index in range(image.n_frames):
            image.seek(index)
            frames.append(np.asarray(image.convert("RGB")).copy())
            durations.append(image.info.get("duration", 60) or 60)
    return frames, durations


def largest_component(mask):
    count, labels, stats, _ = cv2.connectedComponentsWithStats(mask, 8)
    return (labels == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype("uint8") if count > 1 else mask


def extract():
    frames, durations = read_frames(SOURCE)
    with Image.open(STILL) as image:
        reference = np.asarray(image.convert("RGBA").getchannel("A"))
    reference = (reference > 127).astype("uint8")
    gray_reference = cv2.cvtColor(frames[0], cv2.COLOR_RGB2GRAY)
    flow_engine = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    height, width = reference.shape
    xx, yy = np.meshgrid(np.arange(width, dtype="float32"), np.arange(height, dtype="float32"))
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    wide = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41))
    inner = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))
    # The room stays still. Estimate its colors where the dancer moves away.
    stack = np.asarray(frames).astype("int16")
    pink_room = (stack[:, :, :, 0] - stack[:, :, :, 1] > 40) & (stack[:, :, :, 0] - stack[:, :, :, 2] > 12)
    samples = np.where(pink_room[:, :, :, None], stack, np.nan)
    import warnings
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", RuntimeWarning)
        room = np.nanmedian(samples, axis=0)
    room_known = (pink_room.sum(axis=0) >= 11) | (reference == 0)
    room[reference == 0] = stack[0][reference == 0]
    room = np.nan_to_num(room)
    cutouts = []
    for index, rgb in enumerate(frames):
        if index == 0:
            foreground = reference.copy()
        else:
            gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
            flow = flow_engine.calc(gray, gray_reference, None)
            prior = cv2.remap(reference, xx + flow[:, :, 0], yy + flow[:, :, 1],
                              cv2.INTER_NEAREST, borderMode=cv2.BORDER_CONSTANT)
            expanded = cv2.dilate(prior, wide)
            eroded = cv2.erode(prior, inner)
            mask = np.full(reference.shape, cv2.GC_BGD, dtype="uint8")
            mask[expanded > 0] = cv2.GC_PR_BGD
            mask[prior > 0] = cv2.GC_PR_FGD
            mask[eroded > 0] = cv2.GC_FGD
            background_model = np.zeros((1, 65), np.float64)
            foreground_model = np.zeros((1, 65), np.float64)
            cv2.grabCut(cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), mask, None,
                        background_model, foreground_model, 5, cv2.GC_INIT_WITH_MASK)
            foreground = ((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)).astype("uint8")
            difference = np.max(np.abs(rgb.astype("float32") - room), axis=2)
            foreground[room_known & (difference < 34)] = 0
            # Pink scenery can resemble the bow. Keep the body edges close
            # to the neutral-colored fur, particularly below the face.
            color_range = rgb.max(axis=2).astype("int16") - rgb.min(axis=2).astype("int16")
            fur = ((color_range < 30) & (rgb.min(axis=2) > 130)).astype("uint8")
            near_fur = cv2.dilate(fur, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25)))
            foreground[(yy > 110) & (near_fur == 0)] = 0
            foreground = largest_component(foreground)
            foreground = cv2.morphologyEx(foreground, cv2.MORPH_CLOSE, kernel)
        alpha = Image.fromarray(foreground * 255).filter(ImageFilter.GaussianBlur(0.45))
        image = Image.fromarray(rgb).convert("RGBA")
        image.putalpha(alpha)
        cutouts.append(image)
    bounds = Image.fromarray(np.maximum.reduce([np.asarray(i.getchannel("A")) for i in cutouts])).getbbox()
    left, top, right, bottom = bounds
    bounds = (max(0, left - 8), max(0, top - 8), min(width, right + 8), min(height, bottom + 8))
    return [image.crop(bounds) for image in cutouts], durations


def gif_frame(image):
    # Reserve index 255 for transparency, independently of the color palette.
    rgb = Image.new("RGB", image.size, (245, 224, 234))
    rgb.paste(image, mask=image.getchannel("A"))
    indexed = rgb.quantize(colors=255, method=Image.Quantize.MEDIANCUT)
    palette = indexed.getpalette()
    indexed.putpalette((palette + [0] * 768)[:768])
    transparent = image.getchannel("A").point(lambda a: 255 if a < 128 else 0)
    indexed.paste(255, mask=transparent)
    indexed.info["transparency"] = 255
    return indexed


def main():
    frames, durations = extract()
    DEST.mkdir(parents=True, exist_ok=True)
    frames[0].save(DEST / "marie-baile.webp", save_all=True, append_images=frames[1:],
                   duration=durations, loop=0, lossless=True, method=6)
    indexed = [gif_frame(frame) for frame in frames]
    indexed[0].save(DEST / "marie-baile.gif", save_all=True, append_images=indexed[1:],
                    duration=durations, loop=0, transparency=255, disposal=2, optimize=False)
    frames[0].save(DEST / "marie-baile-poster.png")
    # A contact sheet makes artifacts in the extracted edges easy to review.
    sheet = Image.new("RGB", (1000, 240), "#f6e1eb")
    for column, index in enumerate((0, 5, 10, 15, 20)):
        frame = frames[index].copy()
        frame.thumbnail((190, 230))
        sheet.paste(frame, (column * 200 + (200 - frame.width) // 2, 5), frame)
    sheet.save(PREVIEW / "gif-cutout-review.png")


if __name__ == "__main__":
    main()
