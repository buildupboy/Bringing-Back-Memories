param([string]$ImagePath = 'docs/handwriting-synthetic-sample.png')
Add-Type -AssemblyName System.Drawing
$image = [System.Drawing.Bitmap]::FromFile((Resolve-Path -LiteralPath $ImagePath).Path)
try {
  $activeRows = [bool[]]::new($image.Height)
  for ($y = 0; $y -lt $image.Height; $y++) {
    $count = 0
    for ($x = 0; $x -lt $image.Width; $x++) {
      $pixel = $image.GetPixel($x, $y)
      if (($pixel.R + $pixel.G + $pixel.B) -lt 450) { $count++ }
    }
    $activeRows[$y] = $count -ge 4
  }
  $start = -1
  for ($y = 0; $y -le $image.Height; $y++) {
    $active = $y -lt $image.Height -and $activeRows[$y]
    if ($active -and $start -lt 0) { $start = $y }
    if (-not $active -and $start -ge 0) {
      if ($y - $start -ge 4) {
        Write-Output "ink rows: $start..$($y - 1)"
        $runs = [System.Collections.Generic.List[string]]::new()
        $columnStart = -1
        for ($x = 0; $x -le $image.Width; $x++) {
          $ink = $false
          if ($x -lt $image.Width) {
            for ($scanY = $start; $scanY -lt $y; $scanY++) {
              $pixel = $image.GetPixel($x, $scanY)
              if (($pixel.R + $pixel.G + $pixel.B) -lt 450) { $ink = $true; break }
            }
          }
          if ($ink -and $columnStart -lt 0) { $columnStart = $x }
          if (-not $ink -and $columnStart -ge 0) { $runs.Add("$columnStart-$($x - 1)"); $columnStart = -1 }
        }
        Write-Output "ink column runs: $($runs -join ', ')"
      }
      $start = -1
    }
  }
} finally { $image.Dispose() }
