param()
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$paper = Join-Path $root 'assets\papeleria'
$optimized = Join-Path $root 'assets\optimized'
New-Item -ItemType Directory -Path $paper,$optimized -Force | Out-Null

function New-PaperBitmap([int]$width, [int]$height) {
    $bitmap = New-Object System.Drawing.Bitmap $width,$height,([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $bitmap
}
function Get-PaperGraphics($bitmap) {
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics
}
function Save-PaperBitmap($bitmap, [string]$name) {
    $bitmap.Save((Join-Path $paper $name), [System.Drawing.Imaging.ImageFormat]::Png)
}

# A small seamless printed-paper tile.
$tile = New-PaperBitmap 80 80
$g = Get-PaperGraphics $tile
$g.Clear([System.Drawing.Color]::FromArgb(255,251,222,235))
$dot = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(235,255,249,252))
foreach ($point in @(@(16,16),@(56,56))) {
    $g.FillEllipse($dot,$point[0],$point[1],8,8)
}
Save-PaperBitmap $tile 'papel-lunares.png'
$dot.Dispose(); $g.Dispose(); $tile.Dispose()

# A repeating border inspired by printed party stationery.
$trim = New-PaperBitmap 64 20
$g = Get-PaperGraphics $trim
$g.Clear([System.Drawing.ColorTranslator]::FromHtml('#d87aa7'))
$stripe = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml('#edb1ce')),3
$edge = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml('#a94e7c')),1
for ($x = -12; $x -lt 64; $x += 12) {
    $g.DrawLine($stripe,$x,19,($x+14),1)
}
$heart = New-Object System.Drawing.Drawing2D.GraphicsPath
$heart.StartFigure()
$heart.AddBezier(32,16,27,12,23,10,25,6)
$heart.AddBezier(25,6,27,3,30,4,32,7)
$heart.AddBezier(32,7,34,4,37,3,39,6)
$heart.AddBezier(39,6,41,10,37,12,32,16)
$heart.CloseFigure()
$g.FillPath([System.Drawing.Brushes]::White,$heart)
$g.DrawLine($edge,0,0,63,0); $g.DrawLine($edge,0,19,63,19)
Save-PaperBitmap $trim 'borde-impreso.png'
$heart.Dispose(); $stripe.Dispose(); $edge.Dispose(); $g.Dispose(); $trim.Dispose()

# Loose pieces of printed confetti and a curled paper streamer.
$palette = @('#ed83b3','#c49de6','#ffd58d','#f5a7ca','#e499d3','#fff0b4','#db8ebe')
$confetti = New-PaperBitmap 320 180
$g = Get-PaperGraphics $confetti
$g.Clear([System.Drawing.Color]::Transparent)
$random = New-Object System.Random 2005
for ($i=0; $i -lt 45; $i++) {
    $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($palette[$i % $palette.Count]))
    $g.TranslateTransform($random.Next(5,315),$random.Next(5,175))
    $g.RotateTransform($random.Next(0,180))
    $g.FillRectangle($brush,-3,-5,6,10)
    $g.ResetTransform(); $brush.Dispose()
}
Save-PaperBitmap $confetti 'confeti-papel.png'
$g.Dispose(); $confetti.Dispose()

$streamer = New-PaperBitmap 90 200
$g = Get-PaperGraphics $streamer
$g.Clear([System.Drawing.Color]::Transparent)
$ribbon = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml('#ca68a1')),6
$ribbon.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$ribbon.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$curve = New-Object System.Drawing.Drawing2D.GraphicsPath
$curve.AddBezier(20,5,80,10,84,44,45,52)
$curve.AddBezier(45,52,5,61,10,76,47,83)
$curve.AddBezier(47,83,85,91,85,110,44,117)
$curve.AddBezier(44,117,7,125,11,142,48,150)
$curve.AddBezier(48,150,77,158,72,181,40,194)
$g.DrawPath($ribbon,$curve)
Save-PaperBitmap $streamer 'serpentina.png'
$curve.Dispose(); $ribbon.Dispose(); $g.Dispose(); $streamer.Dispose()

$candle = New-PaperBitmap 70 180
$g = Get-PaperGraphics $candle
$g.Clear([System.Drawing.Color]::Transparent)
$pink = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#eb82b1'))
$cream = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#fff0bb'))
$line = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml('#a84d78')),2
$body = New-Object System.Drawing.Rectangle 20,57,30,111
$g.FillRectangle($pink,$body)
$g.SetClip($body)
for ($y=55; $y -lt 180; $y+=22) { $g.FillPolygon($cream,[System.Drawing.Point[]]@(
    (New-Object System.Drawing.Point 18,$y),(New-Object System.Drawing.Point 52,($y-12)),
    (New-Object System.Drawing.Point 52,($y-5)),(New-Object System.Drawing.Point 18,($y+7)))) }
$g.ResetClip(); $g.DrawRectangle($line,$body); $g.DrawLine($line,35,57,35,48)
$flame = New-Object System.Drawing.Drawing2D.GraphicsPath
$flame.AddBezier(35,7,29,23,18,32,26,43)
$flame.AddBezier(26,43,34,55,49,44,44,32)
$flame.AddBezier(44,32,42,23,38,16,35,7)
$flame.CloseFigure()
$g.FillPath($cream,$flame); $g.DrawPath($line,$flame)
Save-PaperBitmap $candle 'vela.png'
$flame.Dispose(); $line.Dispose(); $cream.Dispose(); $pink.Dispose(); $g.Dispose(); $candle.Dispose()

# A strip of cut-paper party flags, with individually printed motifs.
$flags = New-PaperBitmap 1000 145
$g = Get-PaperGraphics $flags
$g.Clear([System.Drawing.Color]::Transparent)
$cord = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255,166,75,115)),3
$g.DrawBezier($cord,0,12,270,61,725,61,999,12)
$outline = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255,164,74,115)),2
$white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(220,255,250,252))
for ($i=0; $i -lt 13; $i++) {
    $x = 22 + $i*75
    $y = [int](15 + 28*[Math]::Sin([Math]::PI*($x+25)/1000))
    $points = [System.Drawing.Point[]]@(
        (New-Object System.Drawing.Point $x,$y),
        (New-Object System.Drawing.Point ($x+48),($y+2)),
        (New-Object System.Drawing.Point ($x+25),($y+77))
    )
    $color = [System.Drawing.ColorTranslator]::FromHtml($palette[$i % $palette.Count])
    $brush = New-Object System.Drawing.SolidBrush $color
    $g.FillPolygon($brush,$points)
    $g.DrawPolygon($outline,$points)
    if ($i % 2 -eq 0) {
        foreach ($d in @(@(10,12),@(26,14),@(17,29),@(24,44))) {
            $g.FillEllipse($white,($x+$d[0]),($y+$d[1]),5,5)
        }
    } else {
        $g.DrawLine($cord,($x+9),($y+12),($x+34),($y+15))
        $g.DrawLine($cord,($x+14),($y+27),($x+30),($y+29))
    }
    $brush.Dispose()
}
Save-PaperBitmap $flags 'banderines.png'
$white.Dispose(); $outline.Dispose(); $cord.Dispose(); $g.Dispose(); $flags.Dispose()

# Smaller web copies preserve the full-resolution source illustrations.
$sizes = @{
    'assets\decorations\pink-bow.png'=320
    'assets\decorations\balloons.png'=350
    'assets\decorations\birthday-cake.png'=420
    'assets\decorations\butterfly.png'=260
    'assets\decorations\flowers.png'=300
    'assets\characters\gatito nuevo.png'=640
    'assets\characters\gatita-mapa.png'=420
    'assets\papeleria\cartel-escarchado.png'=1000
    'assets\papeleria\regalo-estrellitas.png'=300
}
foreach ($entry in $sizes.GetEnumerator()) {
    $source = Join-Path $root $entry.Key
    $image = [System.Drawing.Image]::FromFile($source)
    $width = [Math]::Min([int]$entry.Value,$image.Width)
    $height = [int][Math]::Round($image.Height*$width/$image.Width)
    $bitmap = New-PaperBitmap $width $height
    $graphics = Get-PaperGraphics $bitmap
    $graphics.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
    $graphics.DrawImage($image,0,0,$width,$height)
    $name = [System.IO.Path]::GetFileName($source).Replace(' ', '-')
    $bitmap.Save((Join-Path $optimized $name),[System.Drawing.Imaging.ImageFormat]::Png)
    $graphics.Dispose(); $bitmap.Dispose(); $image.Dispose()
}

# The supplied animated reference also provides a transparent Marie pose.
$reference = [System.Drawing.Image]::FromFile((Join-Path $root 'referencias\gata-marie-corazones.gif'))
$reference.SelectActiveFrame([System.Drawing.Imaging.FrameDimension]::Time,0) | Out-Null
$pose = New-PaperBitmap $reference.Width $reference.Height
$g = Get-PaperGraphics $pose
$g.Clear([System.Drawing.Color]::Transparent)
$g.DrawImage($reference,0,0,$reference.Width,$reference.Height)
$g.Dispose()
$left=$pose.Width; $top=$pose.Height; $right=0; $bottom=0
for ($y=0; $y -lt $pose.Height; $y++) {
    for ($x=0; $x -lt $pose.Width; $x++) {
        if ($pose.GetPixel($x,$y).A -gt 0) {
            $left=[Math]::Min($left,$x); $top=[Math]::Min($top,$y)
            $right=[Math]::Max($right,$x); $bottom=[Math]::Max($bottom,$y)
        }
    }
}
$cropped = New-PaperBitmap ($right-$left+1) ($bottom-$top+1)
$g = Get-PaperGraphics $cropped
$g.DrawImage($pose,0,0,(New-Object System.Drawing.Rectangle $left,$top,$cropped.Width,$cropped.Height),[System.Drawing.GraphicsUnit]::Pixel)
$cropped.Save((Join-Path $root 'assets\characters\marie-corazones.png'),[System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $cropped.Dispose(); $pose.Dispose(); $reference.Dispose()
