param(
  [Parameter(Mandatory = $true)]
  [string]$Path
)

Add-Type -AssemblyName System.Drawing

$full = [IO.Path]::GetFullPath($Path)
$bmp = [System.Drawing.Bitmap]::FromFile($full)
$rect = New-Object System.Drawing.Rectangle 0, 0, $bmp.Width, $bmp.Height
$data = $bmp.LockBits(
  $rect,
  [System.Drawing.Imaging.ImageLockMode]::ReadWrite,
  [System.Drawing.Imaging.PixelFormat]::Format32bppArgb
)
$bytes = New-Object byte[] ($data.Stride * $bmp.Height)
[Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $bytes.Length)
for ($i = 0; $i -lt $bytes.Length; $i += 4) {
  if ($bytes[$i + 3] -eq 0) {
    $bytes[$i] = 0
    $bytes[$i + 1] = 0
    $bytes[$i + 2] = 0
  }
}
[Runtime.InteropServices.Marshal]::Copy($bytes, 0, $data.Scan0, $bytes.Length)
$bmp.UnlockBits($data)
$temp = "$full.tmp.png"
$bmp.Save($temp, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
Move-Item -Force $temp $full
Write-Output "Cleared RGB on transparent pixels in $full"
