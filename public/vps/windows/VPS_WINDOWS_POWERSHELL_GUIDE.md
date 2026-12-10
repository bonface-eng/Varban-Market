# Skydale Global Market VPS — Windows, PowerShell and CMD Operations Guide

**Audience:** Customers and administrators using a Windows 10/11 workstation to manage a Windows Server VPS.
**Scope:** First connection, Remote Desktop, PowerShell execution, CMD launchers, connectivity tests, health reports, trading-workstation preparation, routine maintenance and incident response.
**Script directory:** public/vps/windows/
**Revision:** 22 November 2026.

> **Security notice:** These utilities are diagnostics and local convenience tools. They do not provision a VPS, create firewall rules, change administrator passwords, install trading software, submit trades or guarantee uptime. Use only the actual host, port, username and operating-system image issued for your VPS. Never put a password, API key, wallet seed, broker credential or private key in a script, command-line argument, RDP file or support ticket.

---

## 1. The two computers in a VPS workflow

A Windows VPS workflow uses two distinct computers:

1. **Your local workstation** — the Windows laptop or desktop from which you connect. Run the connectivity test and RDP profile generator here.
2. **The remote Windows Server** — the VPS hosted in the provider's data centre. Run the health-report script inside this remote session.

Do not confuse a local connectivity test with a server health report. A failed TCP test can be caused by your local network, an upstream firewall, a provider security group, an incorrect IP address or a stopped Remote Desktop service. A server-side health report cannot diagnose every upstream routing or ISP issue.

The Windows Server edition, licensing, available resources, Remote Desktop policy and provider network controls depend on the purchased plan and image. This guide does not assume every instance uses the same Windows build or that every customer receives an Administrator account.

## 2. Collect the correct connection information

Before connecting, open your order or instance details in the authenticated Varban VPS area. Confirm that the provider reports the instance as deployed or ready. Collect the following information:

- Public IPv4 address or provider-issued DNS hostname.
- Remote Desktop TCP port. The standard port is 3389, but a provider may assign a different port.
- Username exactly as supplied. Do not assume the account is named Administrator.
- Temporary password or initial credential, delivered through the provider's approved secure channel.
- Server region and operating-system image.
- Provider support and recovery route in case remote access fails.

Do not use an IP address copied from an old email or another VPS. Do not substitute an example address from this guide. If the instance details are incomplete, wait for provisioning to finish or contact support.

### Documentation-only sample values

The address 203.0.113.10 belongs to a documentation-only example range. It is not a real Varban server.

| Field | Example | Replace with |
|---|---|---|
| Host | 203.0.113.10 | VPS public IP or hostname |
| Port | 3389 | Provider-assigned RDP port |
| Username | Administrator | Assigned account |
| Password | Not shown | Approved secure credential delivery |

## 3. Prepare your local Windows workstation

1. Install Windows updates and restart if Windows requests it.
2. Use a trusted network. Avoid connecting to administrative services over public Wi-Fi unless you are using a trusted VPN.
3. Confirm the date and time on your local computer are correct. Large clock differences can cause authentication and certificate problems.
4. Keep Microsoft Defender or your approved endpoint protection enabled.
5. Close untrusted remote-access tools. Avoid saving credentials on a shared or public computer.
6. Keep the exact VPS hostname, port and username available.
7. Confirm that you have a supported Remote Desktop client. Windows includes Remote Desktop Connection, normally launched with mstsc.

Open Windows Terminal or PowerShell. An ordinary non-administrator PowerShell window is sufficient for the local connectivity test.

## 4. Test DNS and TCP reachability before opening Remote Desktop

Download Test-VpsRdpConnectivity.ps1 from the Varban VPS guide. Open PowerShell in the download folder and run:

~~~powershell
Unblock-File .\Test-VpsRdpConnectivity.ps1
.\Test-VpsRdpConnectivity.ps1 -Server "203.0.113.10" -Port 3389
~~~

Replace the example address and port with the exact values from your instance. If your server uses the standard RDP port, you may omit the Port argument.

The script performs these operations:

- Resolves the host name into one or more IP addresses.
- Calls Windows Test-NetConnection for the selected TCP port.
- Displays the remote address, local interface and source address where available.
- Returns exit code 0 when TCP is reachable, 1 when the TCP test fails and 2 when DNS resolution fails.

A successful result only means a TCP connection was possible at the time of the test. It does **not** confirm that the RDP login is valid, that Network Level Authentication will accept the account, that the certificate is trusted or that the Windows session host is healthy.

### Equivalent built-in command

~~~powershell
Test-NetConnection -ComputerName "203.0.113.10" -Port 3389 -InformationLevel Detailed
~~~

Review the TcpTestSucceeded property. If it is false:

1. Check the host and port against the current VPS instance details.
2. Confirm the server is powered on and provisioning is complete.
3. Check whether your local office, home router or ISP blocks outbound RDP.
4. Ask the provider whether an upstream firewall or security group permits your current public IP.
5. Ask support to verify the server's Remote Desktop service and provider console access.

Do not solve a failed test by turning off every firewall, exposing additional ports or changing the RDP port without a recovery plan.

## 5. Use the CMD launcher

If you prefer Command Prompt, the CMD launcher calls the matching PowerShell script. Open Command Prompt in the folder containing both files:

~~~cmd
Test-VpsRdpConnectivity.cmd
~~~

The launcher prompts for the server host and port. If the port is left blank, it uses 3389. It passes values to PowerShell through environment variables, where the script validates them before DNS or TCP checks. The launcher displays the PowerShell exit code and pauses so the result remains visible.

The CMD file does not contain a second implementation of the network test. It invokes the reviewed PowerShell script in the same directory. Keep the CMD and PS1 files together when copying them.

## 6. Generate a Remote Desktop profile

A connection profile saves connection preferences so that you do not have to re-enter the server host each time. It does not save your password.

Run PowerShell:

~~~powershell
.\New-VpsRdpFile.ps1 -Server "203.0.113.10" -Port 3389 -Username "YOUR_ASSIGNED_USERNAME" -OutputPath "$HOME\Desktop\Varban-VPS.rdp"
~~~

Open the generated profile:

~~~powershell
mstsc "$HOME\Desktop\Varban-VPS.rdp"
~~~

The profile requests credentials interactively and enables the Windows credential security layer where supported. It deliberately disables clipboard, printer, COM-port, smart-card and local-drive redirection by default. This reduces accidental transfer of files and data between your workstation and the VPS. Enable a specific redirection feature only when your workflow requires it and you have assessed the risk.

The profile generator requires the assigned username, validates the host and port, supports IPv4, IPv6 and DNS hostnames, creates the destination folder if necessary and does not embed passwords or tokens. Treat an RDP file as configuration data: it can reveal the server address and username. Store it in a private user folder, not a public shared folder.

## 7. Make the first Remote Desktop connection

1. Start the generated profile, or press Win + R, type mstsc and press Enter.
2. Confirm the Computer field contains the exact VPS host and port.
3. Select Connect.
4. Review any identity or certificate warning. A warning can occur on a newly provisioned server, but it should not be ignored automatically. Confirm the server identity through provider details or support before continuing.
5. Enter the assigned username and initial password when prompted. Use the account format supplied by the provider; Windows accounts may be local machine accounts or domain accounts.
6. If Windows reports invalid credentials, check the username format and keyboard layout before requesting a reset.
7. On first login, change a temporary password using the provider's required procedure. Use a unique password that is not reused on email, broker or Varban accounts.
8. Confirm that you have landed on the expected Windows Server desktop and that the operating-system edition matches the purchased image.

Never paste a password into a public chat, terminal command, script file or ticket. Do not select Remember me on a computer used by other people.

## 8. First-session checks on the VPS

After connecting, confirm that the remote environment is the correct instance. Open PowerShell inside the remote session and run:

~~~powershell
hostname
Get-ComputerInfo | Select-Object WindowsProductName, WindowsVersion, OsBuildNumber, OsArchitecture
Get-Date
Get-CimInstance Win32_OperatingSystem | Select-Object LastBootUpTime, FreePhysicalMemory, TotalVisibleMemorySize
Get-Volume | Select-Object DriveLetter, FileSystemLabel, Size, SizeRemaining
~~~

Compare the operating-system image and approximate resources with the plan information. Cloud virtual hardware may be reported differently from physical hardware, and resource allocation can vary by provider. If the OS or resources materially differ from the order, stop and ask support before installing applications.

Check that the system clock and time zone are suitable for your operational requirements. Do not change the server time zone merely to match your local workstation. Trading platforms, logs and services may use UTC or broker/server time. Document any intentional time-zone setting.

## 9. Run the read-only Windows VPS health report

Run Get-VpsWindowsHealth.ps1 **inside the remote Windows Server session**. The script reads system information and writes a text and JSON report to a folder on the current user's Desktop.

~~~powershell
.\Get-VpsWindowsHealth.ps1
~~~

Choose another output location if required:

~~~powershell
.\Get-VpsWindowsHealth.ps1 -OutputDirectory "C:\VpsReports"
~~~

Or use the CMD launcher:

~~~cmd
Get-VpsWindowsHealth.cmd
~~~

The report includes:

- Windows product, version, build, architecture and last boot time.
- Computer manufacturer/model as reported by the virtual machine.
- Processor name and logical processor count.
- Total/free memory and estimated memory utilization.
- Local fixed-disk capacity, free space and free-space percentage.
- Windows Defender Firewall profile state and default inbound/outbound actions.
- Remote Desktop service state, configured RDP port and local listener status.
- Pending-reboot indicators from common Windows servicing registry locations.
- Up to 20 recent System-log error events from the previous 24 hours.

This is a snapshot, not a continuous monitor or a full security audit. It does not prove that the provider network firewall is correct, backups are restorable, malware is absent or a trading platform is functioning.

### Protect the report

The JSON and text files can contain hostnames, hardware details and event-log messages. Review them before sharing. Redact public IPs, usernames, customer identifiers, broker account references, tokens and other sensitive content. Share the minimum relevant excerpt through the official support channel.

The health script is intentionally read-only. It does not enable RDP, alter firewall rules, create users, install updates, restart services, change the registry or modify trading software.

## 10. PowerShell execution policy and downloaded scripts

Windows may mark downloaded files as originating from the internet. Review the script source before running it. If you obtained the files from the official Skydale Global Market site or repository, remove the downloaded-file marker only from the specific scripts you intend to run:

~~~powershell
Unblock-File .\Test-VpsRdpConnectivity.ps1
Unblock-File .\New-VpsRdpFile.ps1
Unblock-File .\Get-VpsWindowsHealth.ps1
~~~

Do not set the machine-wide execution policy to Unrestricted to run a single script. The CMD launchers use ExecutionPolicy Bypass for that PowerShell process only; this does not change the machine's persistent execution policy. If your organisation enforces script signing or execution policy through Group Policy, follow that policy and ask your administrator for an approved signed copy.

Inspect a script before execution:

~~~powershell
Get-FileHash .\Get-VpsWindowsHealth.ps1 -Algorithm SHA256
Get-AuthenticodeSignature .\Get-VpsWindowsHealth.ps1
Get-Content .\Get-VpsWindowsHealth.ps1
~~~

A missing Authenticode signature does not prove a file is malicious or safe. Verify its origin and compare its hash against a trusted release manifest when one is provided.

## 11. Prepare the VPS for a trading workstation

A VPS is a remote computer, not a trading strategy or execution guarantee. Before installing a trading terminal:

1. Confirm that the operating system and architecture are supported by the software vendor.
2. Download installers from the official platform or broker website only.
3. Check the publisher/signature and installer hash when the vendor publishes one.
4. Install only the components required for your workflow.
5. Sign in using the broker's official authentication flow. Use MFA where available.
6. Start with a demo environment and verify symbol availability, account type, server time, connectivity and application logs.
7. Configure platform updates and restart behaviour deliberately.
8. Confirm how the application behaves after an RDP disconnect, Windows sign-out, server reboot and provider maintenance.
9. Monitor memory, CPU, disk capacity and network stability during a representative test period.
10. Keep a documented process for pausing automation and recovering the session.

Do not put broker passwords, trading API secrets, wallet recovery phrases or withdrawal credentials in a PowerShell script, scheduled-task argument, plain-text configuration file or Windows startup shortcut. Do not assume storing a password in an RDP file is safe.

A remote desktop disconnect is not the same as signing out. Disconnecting normally leaves the remote session running, but application behaviour depends on policy, resource limits and platform settings. Test the exact behaviour on your own server before relying on unattended operation.

## 12. Safe Windows maintenance checklist

### Weekly review

- Check Windows Update status and review available security updates.
- Review disk free space and identify unexpected growth.
- Review CPU and memory use during normal platform activity.
- Inspect Application and System event logs for recurring errors.
- Confirm endpoint protection is active and signatures are current.
- Check for unexpected local accounts, remote-access tools or startup programs.
- Confirm the backup job's last successful run.

### Monthly review

- Apply approved updates during a planned maintenance window.
- Reboot only after checking active trading sessions and application recovery procedures.
- Verify that recovery access is still available.
- Review Remote Desktop exposure and provider firewall allowlists.
- Review account access and remove users who no longer require access.
- Perform a test restore of important files or configuration to a separate location.
- Review provider invoices, renewal dates and plan resource limits.

### Before a planned reboot

1. Stop or pause trading activity using the platform's supported controls.
2. Confirm that open positions and account risk are understood. A VPS reboot does not close broker-side positions.
3. Save platform configuration and logs.
4. Notify any other authorised operator.
5. Restart using Windows' normal restart procedure or the provider console.
6. Wait for the provider and Windows to become ready.
7. Reconnect and verify services, platform state, account connection and logs.

Do not force power off as a routine maintenance technique.

## 13. Troubleshooting reference

| Symptom | Likely areas to check | Safe next action |
|---|---|---|
| Host name does not resolve | Typo, stale DNS, incorrect hostname | Confirm the hostname in the VPS account; retry DNS lookup |
| TCP port test fails | VPS stopped, wrong port, local or provider firewall | Verify instance state and ask support to inspect network policy |
| TCP test succeeds but RDP fails | RDP service, NLA, account rights, certificate, session limits | Record the exact Windows error and request server-side review |
| Credentials rejected | Username format, keyboard layout, expired temporary password | Confirm account format and use approved password reset |
| Black screen after login | Session startup, graphics, resource pressure | Wait briefly, reconnect once, then request console review |
| Session disconnects repeatedly | Network instability, idle policy, resource exhaustion | Compare local network and server logs; avoid disabling security controls |
| Server is slow | CPU/RAM pressure, disk saturation, background updates, network path | Capture health report and resource observations |
| Platform does not reopen after reboot | Startup configuration, user-session dependency, application update | Use vendor-supported recovery instructions; test with a demo account |
| Disk is nearly full | Logs, installers, temporary files, platform data | Identify large files before deleting; preserve logs needed for support |
| RDP certificate warning changes unexpectedly | Host identity changed, rebuild, DNS change, possible interception | Stop and verify identity with provider before entering credentials |

### Useful commands for manual diagnosis

Run these commands on the relevant computer. The local test targets the server; service and listener commands should be run on the VPS itself.

~~~powershell
# Resolve the server name
Resolve-DnsName "your-vps-hostname.example"

# Test the RDP TCP port from your workstation
Test-NetConnection -ComputerName "203.0.113.10" -Port 3389

# On the VPS: inspect the Remote Desktop service
Get-Service -Name TermService

# On the VPS: inspect a local listener on TCP 3389
Get-NetTCPConnection -State Listen -LocalPort (Get-ItemProperty "HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server\WinStations\RDP-Tcp").PortNumber -ErrorAction SilentlyContinue

# On the VPS: inspect firewall profiles without changing them
Get-NetFirewallProfile | Select-Object Name, Enabled, DefaultInboundAction, DefaultOutboundAction

# On the VPS: inspect recent System errors
Get-WinEvent -FilterHashtable @{ LogName = "System"; Level = 2; StartTime = (Get-Date).AddHours(-24) } -MaxEvents 20
~~~

Do not publish complete event logs or command output publicly. Redact sensitive fields before sharing.

## 14. Security actions to avoid

- Do not disable Windows Firewall as a generic RDP fix.
- Do not open RDP to the entire internet if a provider allowlist, VPN or zero-trust access option is available.
- Do not enable anonymous access or weaken Network Level Authentication to work around a login issue.
- Do not use the same password for the VPS, email and broker accounts.
- Do not store credentials in scripts, CMD files, RDP files or shared documents.
- Do not download scripts from unofficial file-sharing sites.
- Do not execute commands copied from an unknown support message without understanding their effect.
- Do not expose database, hypervisor or management interfaces to the public internet.
- Do not assume a backup is valid until a restore has been tested.
- Do not treat a successful port test as proof of security or platform readiness.

## 15. Script reference

| File | Run it on | Purpose | Changes the server? |
|---|---|---|---|
| Test-VpsRdpConnectivity.ps1 | Local Windows computer | DNS and TCP reachability test | No |
| Test-VpsRdpConnectivity.cmd | Local Windows computer | Command Prompt launcher for the test | No |
| New-VpsRdpFile.ps1 | Local Windows computer | Generate an RDP profile without a saved password | Creates a local profile only |
| Get-VpsWindowsHealth.ps1 | Inside the VPS session | Collect a local Windows health snapshot | No |
| Get-VpsWindowsHealth.cmd | Inside the VPS session | Command Prompt launcher for the report | No |

Keep each CMD launcher beside its corresponding PowerShell script. Download files from the same release or repository revision so launchers and scripts match.

## 16. Escalation information for Varban support

If the issue remains unresolved, provide through the authenticated support channel:

- VPS order or instance reference.
- Approximate time and time zone when the issue occurred.
- Your local operating system and network type (home, office or mobile).
- The target hostname/IP and port, shared privately.
- Whether DNS resolved and whether the TCP test succeeded.
- The exact Remote Desktop error text.
- Whether the provider console shows the instance as running.
- A redacted health report, if you can log in.

Never include the password, MFA code, recovery code, private key, wallet seed, broker password or full unredacted event logs.

---

## Operational boundary

The Varban customer guides and scripts help customers connect to and inspect a Windows VPS. They are not a substitute for provider operating-system support, a managed security service, a disaster-recovery plan or broker trading-platform documentation. Server availability, latency, data-centre routing, licensing, backup retention and support response depend on the actual infrastructure provider and the purchased service terms.
