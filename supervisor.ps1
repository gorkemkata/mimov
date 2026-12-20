$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$root = Join-Path $env:LOCALAPPDATA 'PersonalIMDb'
$client = (Resolve-Path 'data/tunnel/tunnel-client.exe').Path
$server = (Resolve-Path 'server.mjs').Path.Replace('\','/')
$id = (Get-Content -Raw -LiteralPath 'data/tunnel.id').Trim()
if ($id -notmatch '^tunnel_[a-zA-Z0-9_-]+$') { throw 'Invalid tunnel id' }
$credential = Join-Path $root 'runtime.dpapi'
$health = Join-Path $root 'health.url'
$lockPath = Join-Path $root 'supervisor.lock'
try { $lock = [IO.File]::Open($lockPath,'OpenOrCreate','ReadWrite','None') }
catch [IO.IOException] { return }
function Set-MovieState($state) {
  ("{0:u} {1} pid={2}" -f (Get-Date),$state,$PID) | Set-Content -LiteralPath (Join-Path $root 'status.txt')
}
function Get-MovieTunnel {
  Get-Process -Name tunnel-client -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $client }
}
try {
  while ($true) {
    try {
      $active = @(Get-MovieTunnel)
      if ($active.Count -eq 0) {
        $secret = (Get-Content -Raw -LiteralPath $credential).Trim() | ConvertTo-SecureString
        $info = New-Object Diagnostics.ProcessStartInfo
        $info.FileName = $client
        $info.WorkingDirectory = $PSScriptRoot
        $info.UseShellExecute = $false
        $info.CreateNoWindow = $true
        $info.Arguments = 'run --control-plane.tunnel-id '+$id+' --mcp.command "node \"'+$server+'\"" --mcp.stdio-failure-policy restart --health.listen-addr 127.0.0.1:0 --health.url-file "'+$health+'"'
        $info.EnvironmentVariables['CONTROL_PLANE_API_KEY'] = [Net.NetworkCredential]::new('', $secret).Password
        $secret.Dispose()
        $child = [Diagnostics.Process]::Start($info)
        $info.EnvironmentVariables.Remove('CONTROL_PLANE_API_KEY')
        Set-MovieState 'started'
        if ($child.WaitForExit(8000)) { Set-MovieState 'early-exit'; Start-Sleep 25 }
        $child.Dispose()
      } else {
        $active[0].WaitForExit(15000) | Out-Null
        foreach ($p in $active) { $p.Dispose() }
      }
    } catch {
      Set-MovieState ('retry-'+$_.Exception.GetType().Name)
      Start-Sleep 15
    }
  }
} finally { $lock.Dispose() }
