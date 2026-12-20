$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'Personal IMDb - one-time tunnel key setup'
$dir = Join-Path $env:LOCALAPPDATA 'PersonalIMDb'
[void][IO.Directory]::CreateDirectory($dir)
Write-Host 'Personal IMDb will save this tunnel-only key encrypted for your Windows user.'
Write-Host 'Paste the OpenAI Tunnels Read + Use key and press Enter. Do not use a TMDB key.'
$key = Read-Host 'Tunnel key' -AsSecureString
$valid = [Net.NetworkCredential]::new('', $key).Password -match '^sk-(?!admin-)[a-zA-Z0-9_-]{20,}$'
if (!$valid) { Write-Host 'Unexpected key format. Nothing saved.'; Read-Host 'Press Enter to close'; exit 1 }
$dest = Join-Path $dir 'runtime.dpapi'
ConvertFrom-SecureString $key | Set-Content -LiteralPath "$dest.tmp" -Encoding ascii
$key.Dispose()
Move-Item -LiteralPath "$dest.tmp" -Destination $dest -Force
Write-Host 'Saved. This window will close automatically.'
Start-Sleep 2
