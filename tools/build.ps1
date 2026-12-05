# build.ps1: builds leedirect's release files into dist\. Runs the tests, zips the extension
# (tools\pack.mjs), and builds the Windows installer (installer\leedirect.iss) when Inno Setup 6
# is installed. Run from anywhere: powershell -ExecutionPolicy Bypass -File tools\build.ps1

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

npm test
if ($LASTEXITCODE -ne 0) { throw 'Tests failed; nothing built.' }

node tools/pack.mjs
if ($LASTEXITCODE -ne 0) { throw 'Packing the zip failed.' }

$version = (Get-Content extension\manifest.json -Raw | ConvertFrom-Json).version
$iscc = @(
  (Get-Command iscc.exe -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source),
  "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe",
  "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe",
  "$env:ProgramFiles\Inno Setup 6\ISCC.exe"
) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

if (-not $iscc) {
  Write-Warning 'Inno Setup 6 is not installed, so the installer was not built. Get it from https://jrsoftware.org/isinfo.php'
} else {
  & $iscc /Qp "/DAppVersion=$version" installer\leedirect.iss
  if ($LASTEXITCODE -ne 0) { throw 'Building the installer failed.' }
}

Get-ChildItem dist | Select-Object Name, Length
