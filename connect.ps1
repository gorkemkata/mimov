$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$client = Join-Path $PSScriptRoot 'data/tunnel/tunnel-client.exe'
if (!(Test-Path -LiteralPath $client)) { throw 'Install the verified OpenAI tunnel client in data/tunnel first.' }
$taskName = 'Personal IMDb - tunnel and app'
if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
  Start-ScheduledTask -TaskName $taskName
  Write-Host 'Personal IMDb background task requested.'
  return
}
if (Get-Process -Name tunnel-client -ErrorAction SilentlyContinue | Where-Object Path -eq $client) {
  Write-Host 'Personal IMDb is already running.'
  return
}
$id = $env:CONTROL_PLANE_TUNNEL_ID
if (!$id -and (Test-Path -LiteralPath 'data/tunnel.id')) { $id = (Get-Content -Raw -LiteralPath 'data/tunnel.id').Trim() }
if (!$id) { $id = Read-Host 'Personal OpenAI workspace tunnel ID' }
if ($id -notmatch '^tunnel_[a-zA-Z0-9_-]+$') { throw 'Expected a tunnel ID' }
$previous = $env:CONTROL_PLANE_API_KEY
try {
  if (!$previous) {
    $secret = Read-Host 'Runtime key with Tunnels Read + Use (never an admin key)' -AsSecureString
    $env:CONTROL_PLANE_API_KEY = [System.Net.NetworkCredential]::new('', $secret).Password
  }
  if (!$env:CONTROL_PLANE_API_KEY -or $env:CONTROL_PLANE_API_KEY.StartsWith('sk-admin-')) { throw 'Runtime key required' }
  $server = (Resolve-Path './server.mjs').Path.Replace('\','/')
  & $client run --control-plane.tunnel-id $id --mcp.command "node `"$server`"" --health.listen-addr 127.0.0.1:0
  if ($LASTEXITCODE) { throw 'Tunnel stopped. Verify workspace association and key permissions.' }
} finally {
  $env:CONTROL_PLANE_API_KEY = $previous
}
