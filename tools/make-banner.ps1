# make-banner.ps1: draws the README banner, assets\banner\banner.svg and banner.png, 1280 x 400:
# the icon, the name and a tagline on the left, and a picture of the settings page on the right.
# Run with Windows PowerShell:
#   powershell -ExecutionPolicy Bypass -File tools\make-banner.ps1
#
# Every shape, text included, is a filled outline, so the files look the same everywhere and need no
# font. The lettering is Cascadia Code (as in the extension) and Selawik, both by Microsoft under the
# SIL Open Font License 1.1. Their official releases are downloaded and checked against the SHA-256
# values below; they are not stored in the repository. The settings page is redrawn here, not a
# screenshot, so no browser is needed; which rules are on is made up. The icon uses the same geometry
# as tools\make-icons.mjs.

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root 'assets\banner'
$downloads = @(
    @{ Url = 'https://github.com/microsoft/cascadia-code/releases/download/v2407.24/CascadiaCode-2407.24.zip'
       Sha256 = 'E67A68EE3386DB63F48B9054BD196EA752BC6A4EBB4DF35ADCE6733DA50C8474'
       Files = @('ttf\static\CascadiaCode-Regular.ttf', 'ttf\static\CascadiaCode-SemiBold.ttf', 'ttf\static\CascadiaCode-Bold.ttf') },
    @{ Url = 'https://github.com/microsoft/Selawik/releases/download/1.01/Selawik_Release.zip'
       Sha256 = '3F62C51E05E3B5A1E6241CF92A371F0BE2EA1183AA87B30718BBD40832A8D423'
       Files = @('selawksl.ttf') }
)

$width = 1280
$height = 400
$to = ' ' + [char]0x2192 + ' '      # a right arrow, written as a code so that this file stays ASCII
$tagline = @('Open a site''s feed, land on its', 'creator page. Post without scrolling.')
$rules = @(
    @{ Name = "TikTok${to}TikTok Studio";          Detail = "tiktok.com $to tiktok.com/tiktokstudio";            On = $true },
    @{ Name = "YouTube${to}YouTube Studio";        Detail = "youtube.com $to studio.youtube.com";                On = $true },
    @{ Name = "Instagram${to}Meta Business Suite"; Detail = "instagram.com $to business.facebook.com";           On = $false },
    @{ Name = "Pinterest${to}Pin builder";         Detail = "pinterest.com $to pinterest.com/pin-creation-tool"; On = $false }
)

# The extension's own colours (extension\theme.css).
$c = @{ ink = '#0A0D12'; panel = '#111720'; line = '#232A35'; text = '#EEF1F4'; muted = '#9AA4B2'
        green = '#22C55E'; ongreen = '#06210F' }

# ---- Fonts ---------------------------------------------------------------------------------------------

$work = Join-Path ([IO.Path]::GetTempPath()) ('leedirect-banner-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force -Path $work, $out | Out-Null
$fonts = New-Object System.Drawing.Text.PrivateFontCollection
$measure = [System.Drawing.Graphics]::FromImage((New-Object System.Drawing.Bitmap(1, 1)))
try {
    $n = 0
    foreach ($d in $downloads) {
        $n++
        $zip = Join-Path $work "font$n.zip"
        curl.exe -fsSL --retry 3 -o $zip $d.Url
        if ($LASTEXITCODE -ne 0) { throw "A font could not be downloaded (curl exit code $LASTEXITCODE): $($d.Url)" }
        $hash = (Get-FileHash $zip -Algorithm SHA256).Hash
        if ($hash -ne $d.Sha256) { throw "The download does not match the expected SHA-256 (got $hash): $($d.Url). Not using it." }
        $dir = Join-Path $work "font$n"
        Expand-Archive $zip -DestinationPath $dir
        foreach ($f in $d.Files) { $fonts.AddFontFile((Join-Path $dir $f)) }
    }
    $family = @{}
    foreach ($f in $fonts.Families) { $family[$f.Name] = $f }
    $mono = $family['Cascadia Code']
    $monoSemi = $family['Cascadia Code SemiBold']
    $sans = $family['Selawik Semilight']
    if (-not ($mono -and $monoSemi -and $sans)) { throw 'Unexpected font family names: ' + (($fonts.Families | ForEach-Object Name) -join ', ') }
    $regular = [System.Drawing.FontStyle]::Regular
    $bold = [System.Drawing.FontStyle]::Bold

    # ---- Shapes --------------------------------------------------------------------------------------------

    $typographic = [System.Drawing.StringFormat]::GenericTypographic.Clone()
    $typographic.FormatFlags = $typographic.FormatFlags -bor [System.Drawing.StringFormatFlags]::MeasureTrailingSpaces

    function New-TextPath($text, $fontFamily, $style, [single]$size, [single]$x, [single]$baseline) {
        $ascent = $size * $fontFamily.GetCellAscent($style) / $fontFamily.GetEmHeight($style)
        $p = New-Object System.Drawing.Drawing2D.GraphicsPath
        $p.AddString($text, $fontFamily, [int]$style, $size, (New-Object System.Drawing.PointF($x, ($baseline - $ascent))), $typographic)
        return , $p
    }

    # How far the pen moves for $text, so differently coloured pieces can follow each other.
    function Get-Advance($text, $fontFamily, $style, [single]$size) {
        $font = New-Object System.Drawing.Font($fontFamily, $size, $style, [System.Drawing.GraphicsUnit]::Pixel)
        $w = $measure.MeasureString($text, $font, (New-Object System.Drawing.PointF(0, 0)), $typographic).Width
        $font.Dispose()
        return [single]$w
    }

    function New-RoundedRect([single]$x, [single]$y, [single]$w, [single]$h, [single]$r) {
        $p = New-Object System.Drawing.Drawing2D.GraphicsPath
        $d = 2 * $r
        $p.AddArc($x, $y, $d, $d, 180, 90)
        $p.AddArc(($x + $w - $d), $y, $d, $d, 270, 90)
        $p.AddArc(($x + $w - $d), ($y + $h - $d), $d, $d, 0, 90)
        $p.AddArc($x, ($y + $h - $d), $d, $d, 90, 90)
        $p.CloseFigure()
        return , $p
    }

    function New-Rect([single]$x, [single]$y, [single]$w, [single]$h) {
        $p = New-Object System.Drawing.Drawing2D.GraphicsPath
        $p.AddRectangle((New-Object System.Drawing.RectangleF($x, $y, $w, $h)))
        return , $p
    }

    function New-Circle([single]$cx, [single]$cy, [single]$r) {
        $p = New-Object System.Drawing.Drawing2D.GraphicsPath
        $p.AddEllipse(($cx - $r), ($cy - $r), (2 * $r), (2 * $r))
        return , $p
    }

    # Each element: a path and the colour key that fills it, optionally a 1-pixel outline.
    $elements = New-Object System.Collections.Generic.List[object]
    function Add([object]$path, [string]$fill, [string]$stroke = $null) {
        $path.FillMode = [System.Drawing.Drawing2D.FillMode]::Winding
        $elements.Add(@{ Path = $path; Fill = $fill; Stroke = $stroke })
    }

    # Text in several colours on one line: pieces of @(text, colour key).
    function Add-Line($pieces, $fontFamily, $style, [single]$size, [single]$x, [single]$baseline) {
        foreach ($piece in $pieces) {
            Add (New-TextPath $piece[0] $fontFamily $style $size $x $baseline) $piece[1]
            $x += Get-Advance $piece[0] $fontFamily $style $size
        }
        return $x
    }

    Add (New-RoundedRect 0.5 0.5 ($width - 1) ($height - 1) 20) 'ink' 'line'

    # The icon: two arrows and a bar on a rounded square, as in tools\make-icons.mjs (128 x 128 grid).
    $s = [single]112; $ox = [single]64; $oy = [single](($height - $s) / 2)
    $k = $s / 128
    $pt = { param($x, $y) New-Object System.Drawing.PointF(($ox + $x * $k), ($oy + $y * $k)) }
    Add (New-RoundedRect $ox $oy $s $s (26 * $k)) 'panel' 'line'
    $mark = New-Object System.Drawing.Drawing2D.GraphicsPath
    $mark.AddPolygon([System.Drawing.PointF[]]@((& $pt 26 36), (& $pt 26 92), (& $pt 60 64)))
    $mark.AddPolygon([System.Drawing.PointF[]]@((& $pt 58 36), (& $pt 58 92), (& $pt 92 64)))
    $mark.AddPolygon([System.Drawing.PointF[]]@((& $pt 92 36), (& $pt 103 36), (& $pt 103 92), (& $pt 92 92)))
    Add $mark 'green'

    # Name and tagline.
    $textX = [single]($ox + $s + 30)
    [void](Add-Line @(@('leedirect', 'text'), @('_', 'green')) $mono $bold 58 $textX 192)
    Add (New-TextPath $tagline[0] $sans $regular 24 ($textX + 2) 236) 'muted'
    Add (New-TextPath $tagline[1] $sans $regular 24 ($textX + 2) 268) 'muted'

    # The settings page, redrawn.
    $px = [single]676; $py = [single]32; $pw = [single]564; $ph = [single]336
    Add (New-RoundedRect $px $py $pw $ph 12) 'panel' 'line'
    [void](Add-Line @(@('$ ', 'green'), @('leedirect ', 'text'), @('--settings', 'muted'), @('_', 'green')) $mono $bold 18 ($px + 24) ($py + 38))
    Add (New-Rect ($px + 1) ($py + 58) ($pw - 2) 1) 'line'
    [void](Add-Line @(@('## ', 'green'), @('rules ', 'text'), @('[4]', 'muted')) $mono $bold 15 ($px + 24) ($py + 90))
    $btnW = [single]104
    Add (New-RoundedRect ($px + $pw - 24 - $btnW) ($py + 72) $btnW 26 7) 'green'
    Add (New-TextPath '+ new rule' $monoSemi $regular 12 ($px + $pw - 24 - $btnW + 14) ($py + 89)) 'ongreen'

    $rowH = [single]52; $top = [single]($py + 108)
    for ($i = 0; $i -lt $rules.Count; $i++) {
        $r = $rules[$i]
        if ($i -gt 0) { Add (New-Rect ($px + 24) $top ($pw - 48) 1) 'line' }
        Add (New-Circle ($px + 30) ($top + 18) 4.5) $(if ($r.On) { 'green' } else { 'muted' })
        Add (New-TextPath $r.Name $monoSemi $regular 15 ($px + 46) ($top + 23)) 'text'
        Add (New-TextPath $r.Detail $mono $regular 12 ($px + 46) ($top + 41)) 'muted'
        # On/off switch, as in theme.css: 38 x 22, knob 14.
        $sx = [single]($px + $pw - 24 - 38); $sy = [single]($top + 15)
        if ($r.On) {
            Add (New-RoundedRect $sx $sy 38 22 11) 'green'
            Add (New-Circle ($sx + 27) ($sy + 11) 7) 'ongreen'
        } else {
            Add (New-RoundedRect $sx $sy 38 22 11) 'ink' 'line'
            Add (New-Circle ($sx + 11) ($sy + 11) 7) 'muted'
        }
        $top += $rowH
    }

    # ---- Output --------------------------------------------------------------------------------------------

    $inv = [Globalization.CultureInfo]::InvariantCulture
    function F([double]$v) { $v.ToString('0.##', $inv) }

    function Get-PathData($path) {
        $pts = $path.PathPoints; $types = $path.PathTypes
        $sb = New-Object System.Text.StringBuilder
        $i = 0
        while ($i -lt $pts.Length) {
            $kind = $types[$i] -band 0x07
            if ($kind -eq 0) { [void]$sb.Append('M').Append((F $pts[$i].X)).Append(' ').Append((F $pts[$i].Y)); $last = $i }
            elseif ($kind -eq 1) { [void]$sb.Append('L').Append((F $pts[$i].X)).Append(' ').Append((F $pts[$i].Y)); $last = $i }
            else {
                [void]$sb.Append('C')
                for ($j = 0; $j -lt 3; $j++) { [void]$sb.Append((F $pts[$i + $j].X)).Append(' ').Append((F $pts[$i + $j].Y)); if ($j -lt 2) { [void]$sb.Append(' ') } }
                $i += 2; $last = $i
            }
            if ($types[$last] -band 0x80) { [void]$sb.Append('Z') }
            $i++
        }
        return $sb.ToString()
    }

    # SVG.
    $label = 'leedirect: ' + ($tagline -join ' ')
    $svg = New-Object System.Text.StringBuilder
    [void]$svg.AppendLine(('<svg xmlns="http://www.w3.org/2000/svg" width="{0}" height="{1}" viewBox="0 0 {0} {1}" role="img" aria-labelledby="title">' -f $width, $height))
    [void]$svg.AppendLine("  <title id=""title"">$label</title>")
    foreach ($e in $elements) {
        $stroke = if ($e.Stroke) { ' stroke="{0}" stroke-width="1"' -f $c[$e.Stroke] } else { '' }
        [void]$svg.AppendLine(('  <path fill="{0}"{1} d="{2}"/>' -f $c[$e.Fill], $stroke, (Get-PathData $e.Path)))
    }
    [void]$svg.AppendLine('</svg>')
    [IO.File]::WriteAllText((Join-Path $out 'banner.svg'), $svg.ToString().Replace("`r`n", "`n"), (New-Object System.Text.UTF8Encoding($false)))

    # PNG, drawn from the same paths.
    $bmp = New-Object System.Drawing.Bitmap($width, $height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)
    foreach ($e in $elements) {
        $brush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml($c[$e.Fill]))
        $g.FillPath($brush, $e.Path)
        $brush.Dispose()
        if ($e.Stroke) {
            $pen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml($c[$e.Stroke]), 1)
            $g.DrawPath($pen, $e.Path)
            $pen.Dispose()
        }
    }
    $g.Dispose()
    $bmp.Save((Join-Path $out 'banner.png'), [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()

    foreach ($e in $elements) { $e.Path.Dispose() }
    'Wrote ' + ((Get-ChildItem $out | ForEach-Object { '{0} ({1:N0} KB)' -f $_.Name, ($_.Length / 1KB) }) -join ', ')
}
finally {
    $measure.Dispose()
    $fonts.Dispose()
    Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue
}
