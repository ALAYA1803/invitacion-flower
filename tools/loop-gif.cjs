// Copy a GIF with an infinite Netscape loop, preserving its image data.
const fs = require("node:fs");
const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error("Uso: node tools/loop-gif.cjs entrada.gif salida.gif");
const gif = fs.readFileSync(input);
if (!/^GIF8[79]a$/.test(gif.toString("ascii", 0, 6)) || gif.length < 14) {
  throw new Error("El archivo no es un GIF válido.");
}
const marker = Buffer.from("NETSCAPE2.0");
const position = gif.indexOf(marker, 13);
let result;
if (position >= 0 && gif[position + 11] === 3 && gif[position + 12] === 1) {
  result = Buffer.from(gif);
  result.writeUInt16LE(0, position + 13);
} else {
  const packed = gif[10];
  const tableBytes = (packed & 0x80) ? 3 * (2 ** ((packed & 7) + 1)) : 0;
  const offset = 13 + tableBytes;
  const extension = Buffer.concat([Buffer.from([0x21, 0xff, 0x0b]), marker,
    Buffer.from([3, 1, 0, 0, 0])]);
  result = Buffer.concat([gif.subarray(0, offset), extension, gif.subarray(offset)]);
}
fs.writeFileSync(output, result);
