[CmdletBinding(SupportsShouldProcess=$true, ConfirmImpact="Medium")]
param(
 [Parameter(Mandatory=$true)][ValidateNotNullOrEmpty()][string]$Server,
 [ValidateRange(1,65535)][int]$Port=3389,
 [Parameter(Mandatory=$true)][ValidateNotNullOrEmpty()][string]$Username,
 [string]$OutputPath=(Join-Path $env:USERPROFILE "Desktop\Varban-VPS.rdp")
)
Set-StrictMode -Version Latest
$ErrorActionPreference="Stop"
$parsedAddress = $null
if (-not [System.Net.IPAddress]::TryParse($Server, [ref]$parsedAddress) -and $Server -notmatch '^(?=.{1,253}$)([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)(\.([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?))*$') { throw "Server must be a valid IP address or DNS hostname." }
if (Test-Path $OutputPath) { throw "The output file already exists. Choose another -OutputPath to avoid overwriting an existing connection profile." }
$destination=[System.IO.Path]::GetFullPath($OutputPath)
$folder=Split-Path -Parent $destination
if (-not (Test-Path $folder)) { New-Item -ItemType Directory -Path $folder -Force | Out-Null }
$isIpv6 = $parsedAddress -and $parsedAddress.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetworkV6
$hostPart = if ($isIpv6) { "[$Server]" } else { $Server }
$address=if ($Port -eq 3389) { $hostPart } else { "$($hostPart):$Port" }
$lines=@(
 "full address:s:$address"
 "username:s:$Username"
 "prompt for credentials:i:1"
 "authentication level:i:2"
 "enablecredsspsupport:i:1"
 "negotiate security layer:i:1"
 "redirectclipboard:i:0"
 "redirectprinters:i:0"
 "redirectcomports:i:0"
 "redirectsmartcards:i:0"
 "drivestoredirect:s:"
 "audiomode:i:0"
 "screen mode id:i:2"
 "use multimon:i:0"
 "compression:i:1"
 "networkautodetect:i:1"
 "bandwidthautodetect:i:1"
)
if ($PSCmdlet.ShouldProcess($destination,"Create password-free RDP profile")) {
 $lines | Set-Content -Path $destination -Encoding ASCII
 Write-Host "RDP profile created: $destination" -ForegroundColor Green
 Write-Host "No password is stored. Windows will prompt when you connect."
 Write-Host "Open it with Remote Desktop Connection (mstsc)."
}
