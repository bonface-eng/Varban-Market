[CmdletBinding()]
param(
  [string]$Server=$env:VARBAN_SERVER,
  [string]$Port=$env:VARBAN_PORT
)
Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
if ([string]::IsNullOrWhiteSpace($Server)) { Write-Error "Usage: provide a server hostname or IP address."; exit 2 }
if ([string]::IsNullOrWhiteSpace($Port)) { $Port = "3389" }
[int]$PortNumber = 0
if (-not [int]::TryParse($Port, [ref]$PortNumber) -or $PortNumber -lt 1 -or $PortNumber -gt 65535) {
  Write-Error "Port must be a whole number between 1 and 65535."; exit 2
}
$ip = $null
$isIp = [System.Net.IPAddress]::TryParse($Server, [ref]$ip)
if (-not $isIp -and $Server -notmatch '^(?=.{1,253}$)([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)(\.([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?))*$') {
  Write-Error "Server must be a valid IP address or DNS hostname."; exit 2
}
try {
  $addresses = [System.Net.Dns]::GetHostAddresses($Server)
  $addresses | ForEach-Object { Write-Host $_.IPAddressToString }
} catch { Write-Error "DNS lookup failed: $($_.Exception.Message)"; exit 2 }
$result = Test-NetConnection -ComputerName $Server -Port $PortNumber -InformationLevel Detailed
$result | Select-Object ComputerName,RemoteAddress,InterfaceAlias,SourceAddress,TcpTestSucceeded | Format-List
if ($result.TcpTestSucceeded) { Write-Host "TCP reachable. This does not validate RDP credentials." -ForegroundColor Green; exit 0 }
Write-Warning "TCP unreachable. Check instance status, host, port and provider/network firewall. Do not disable firewalls."
exit 1
