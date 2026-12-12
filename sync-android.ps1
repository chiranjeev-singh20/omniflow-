$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Target = Join-Path $Root 'android\app\src\main\assets\www'

if (Test-Path $Target) {
  Remove-Item -Recurse -Force $Target
}
New-Item -ItemType Directory -Force -Path $Target | Out-Null

Copy-Item (Join-Path $Root 'index.html') -Destination $Target -Force
Copy-Item (Join-Path $Root 'src') -Destination (Join-Path $Target 'src') -Recurse -Force

Write-Host "Synced index.html and src/ into $Target (0 npm required)."
