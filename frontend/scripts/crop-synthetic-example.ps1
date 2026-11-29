Add-Type -AssemblyName System.Drawing
$inputPath = (Resolve-Path -LiteralPath 'docs/handwriting-synthetic-sample.png').Path
$outputDir = Join-Path (Get-Location) 'docs/handwriting-experiment'
New-Item -ItemType Directory -Path $outputDir -Force | Out-Null
$image = [System.Drawing.Bitmap]::FromFile($inputPath)
try {
  # Coordinates were manually inspected for this single synthetic image, not detected automatically.
  $pieces = @(
    @{ Name = '01-sa.png'; Left = 65; Right = 174 },
    @{ Name = '02-rang.png'; Left = 174; Right = 261 },
    @{ Name = '03-ha.png'; Left = 261; Right = 350 },
    @{ Name = '04-neun.png'; Left = 350; Right = 425 }
  )
  foreach ($piece in $pieces) {
    $rect = [System.Drawing.Rectangle]::new($piece.Left, 60, $piece.Right - $piece.Left, 115)
    $crop = $image.Clone($rect, $image.PixelFormat)
    try { $crop.Save((Join-Path $outputDir $piece.Name), [System.Drawing.Imaging.ImageFormat]::Png) }
    finally { $crop.Dispose() }
  }
  Write-Output "Saved four manually cropped glyph candidates to $outputDir"
} finally { $image.Dispose() }
