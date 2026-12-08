[CmdletBinding()]
param([string]$OutputDirectory=(Join-Path $env:USERPROFILE "Desktop\Varban-VPS-Health"))
Set-StrictMode -Version Latest
$ErrorActionPreference="Stop"
function Get-PendingReboot {
 $keys=@(
  "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootPending",
  "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update\RebootRequired"
 )
 foreach($key in $keys){ if(Test-Path $key){ return $true } }
 try {
  $item=Get-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager" -Name PendingFileRenameOperations -ErrorAction Stop
  if($item.PendingFileRenameOperations){ return $true }
 } catch {}
 return $false
}
Write-Host "VARBAN VPS - READ-ONLY WINDOWS HEALTH REPORT" -ForegroundColor Cyan
$os=Get-CimInstance Win32_OperatingSystem
$computer=Get-CimInstance Win32_ComputerSystem
$cpu=Get-CimInstance Win32_Processor | Select-Object -First 1
$uptime=(Get-Date)-$os.LastBootUpTime
$disks=@(Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" | ForEach-Object {
 [pscustomobject]@{
  Drive=$_.DeviceID; Label=$_.VolumeName
  SizeGB=if($_.Size){[math]::Round($_.Size/1GB,2)}else{$null}
  FreeGB=if($_.FreeSpace){[math]::Round($_.FreeSpace/1GB,2)}else{$null}
  FreePercent=if($_.Size -gt 0){[math]::Round($_.FreeSpace/$_.Size*100,1)}else{$null}
 }
})
$firewall=@(Get-NetFirewallProfile -ErrorAction SilentlyContinue | Select-Object Name,Enabled,DefaultInboundAction,DefaultOutboundAction)
$rdp=Get-Service TermService -ErrorAction SilentlyContinue
$rdpPort = 3389
try { $rdpPort = [int](Get-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server\WinStations\RDP-Tcp" -Name PortNumber -ErrorAction Stop).PortNumber } catch {}
$listeners=@(Get-NetTCPConnection -State Listen -LocalPort $rdpPort -ErrorAction SilentlyContinue | Select-Object -First 5 LocalAddress,LocalPort,State,OwningProcess)
$errors=@()
try {
 $errors=@(Get-WinEvent -FilterHashtable @{LogName="System";Level=2;StartTime=(Get-Date).AddHours(-24)} -MaxEvents 20 -ErrorAction Stop | Select-Object TimeCreated,ProviderName,Id,LevelDisplayName,Message)
} catch {}
$report=[pscustomobject]@{
 GeneratedAt=(Get-Date).ToString("o"); Computer=$env:COMPUTERNAME
 OperatingSystem=[pscustomobject]@{Caption=$os.Caption;Version=$os.Version;Build=$os.BuildNumber;Architecture=$os.OSArchitecture;LastBoot=$os.LastBootUpTime;Uptime=$uptime.ToString();PendingReboot=(Get-PendingReboot)}
 Hardware=[pscustomobject]@{Manufacturer=$computer.Manufacturer;Model=$computer.Model;Processor=$cpu.Name;LogicalProcessors=$computer.NumberOfLogicalProcessors;TotalMemoryGB=[math]::Round($computer.TotalPhysicalMemory/1GB,2);FreeMemoryGB=[math]::Round($os.FreePhysicalMemory*1KB/1GB,2);MemoryUsedPercent=if($computer.TotalPhysicalMemory -gt 0){[math]::Round((1-(($os.FreePhysicalMemory*1KB)/$computer.TotalPhysicalMemory))*100,1)}else{$null}}
 Disks=$disks; FirewallProfiles=$firewall
 RemoteDesktop=[pscustomobject]@{ServiceStatus=if($rdp){$rdp.Status.ToString()}else{"Not found"};ConfiguredPort=$rdpPort; TcpListeners=$listeners}
 RecentSystemErrors=$errors
}
New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
$stamp=Get-Date -Format "yyyyMMdd-HHmmss"
$json=Join-Path $OutputDirectory "vps-health-$stamp.json"
$txt=Join-Path $OutputDirectory "vps-health-$stamp.txt"
$report | ConvertTo-Json -Depth 7 | Set-Content -Path $json -Encoding UTF8
$lines=@(
 "VARBAN VPS WINDOWS HEALTH REPORT"
 "Generated: $($report.GeneratedAt)"
 "Computer: $($report.Computer)"
 ""
 "OPERATING SYSTEM"
 ($report.OperatingSystem | Format-List | Out-String)
 "HARDWARE"
 ($report.Hardware | Format-List | Out-String)
 "DISKS"
 ($report.Disks | Format-Table -AutoSize | Out-String)
 "FIREWALL PROFILES"
 ($report.FirewallProfiles | Format-Table -AutoSize | Out-String)
 "REMOTE DESKTOP"
 ($report.RemoteDesktop | Format-List | Out-String)
 "RECENT SYSTEM ERRORS (up to 20, last 24 hours)"
 ($report.RecentSystemErrors | Format-List | Out-String)
)
$lines | Set-Content -Path $txt -Encoding UTF8
Write-Host "Report created:" -ForegroundColor Green
Write-Host "Text: $txt"
Write-Host "JSON: $json"
Write-Host "Review and redact reports before sharing; event messages can contain sensitive information."
Write-Host "Read-only: no services, firewall rules, accounts, updates or registry settings were changed."
