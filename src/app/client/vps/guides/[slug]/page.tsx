import Link from "next/link";
import placeholderImages from "@/app/lib/placeholder-images.json";
import VpsPageBanner from "@/components/vps/VpsPageBanner";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import CopyCodeBlock from "@/components/vps/CopyCodeBlock";
import VpsGuideProfileSummary from "@/components/vps/VpsGuideProfileSummary";

type Guide = { title: string; summary: string; platform: string; steps: { title: string; body: string }[]; checks: string[]; next?: string; previous?: string; downloads?: { label: string; href: string; description: string }[]; commands?: { title: string; code: string }[] };
const guides: Record<string, Guide> = {
  "windows-remote-desktop": {
    title: "Connect from Windows with Remote Desktop",
    summary: "Use the Windows Remote Desktop client to access a Windows Server VPS. You need the public IP or hostname, the assigned username and a temporary password from your provider.",
    platform: "Windows Server",
    steps: [
      { title: "Confirm the server is ready", body: "Use the server address and connection status supplied in your VPS account. Do not try to connect while the provider still reports provisioning or pending." },
      { title: "Open Remote Desktop Connection", body: "On Windows, open Start and search for Remote Desktop Connection, or run mstsc. On a supported device, you can also use the Microsoft Remote Desktop client." },
      { title: "Enter the server address", body: "Enter the exact public IP address or hostname from your provider. Keep the port at its documented value unless the provider tells you otherwise." },
      { title: "Verify and sign in", body: "Check that the certificate or host identity is expected. Sign in with the assigned account. If a temporary password was issued, change it immediately after first login." },
      { title: "Disconnect safely", body: "Sign out or disconnect using the remote session menu. Avoid hard power-off unless the server is unresponsive and support has advised it." }
    ],
    checks: ["Enable Network Level Authentication where supported.", "Use a unique administrator password and multi-factor authentication if available.", "Restrict Remote Desktop access to trusted IPs or a VPN when possible.", "Never send passwords or private credentials through chat or email."],
    next: "windows-powershell"
  },
  "windows-powershell": {
    title: "Windows VPS administration with PowerShell and CMD",
    summary: "A detailed Windows Server operations guide with downloadable PowerShell diagnostics, CMD launchers, Remote Desktop profile setup, first-login checks, maintenance procedures and incident troubleshooting.",
    platform: "Windows Server · PowerShell · Command Prompt",
    steps: [
      { title: "Understand where each command runs", body: "Use the connectivity test and RDP profile generator on your own Windows workstation. Run the Windows health report after you have connected to the VPS. These are different computers: a local port test does not inspect remote Windows services, and a server-side report cannot diagnose every upstream firewall or ISP issue." },
      { title: "Collect the exact connection details", body: "From your authenticated VPS order, record the provider-issued public IP address or hostname, RDP TCP port, assigned username and server status. The standard RDP port is 3389, but use the actual port assigned to your instance. Do not copy a sample address from this guide or assume every server uses the Administrator account." },
      { title: "Test DNS and TCP before connecting", body: "Download Test-VpsRdpConnectivity.ps1 and run it in PowerShell with -Server set to your real host and -Port set to the provider's port. A successful TCP test means only that the port accepted a connection at that moment. It does not validate credentials, Network Level Authentication, certificates or the health of the remote desktop session host." },
      { title: "Use the CMD launcher when preferred", body: "Test-VpsRdpConnectivity.cmd prompts for the server host and port, then passes them to the PowerShell validator through environment variables. Keep the CMD and PS1 files in the same folder. The CMD file invokes PowerShell and returns its exit code; it does not implement a separate network test." },
      { title: "Create a password-free RDP profile", body: "Run New-VpsRdpFile.ps1 with the actual host, port and username. It creates a local .rdp file that requests credentials interactively and disables clipboard, printer, COM-port, smart-card and local-drive redirection by default. The profile does not store a password. Treat it as sensitive because it contains the server address and username." },
      { title: "Verify server identity and complete first login", body: "Open the profile with mstsc, check the target host, review certificate or identity warnings and verify the server identity through the provider before entering credentials. Use the assigned initial credential only in the Windows credential prompt, then change a temporary password using the provider's approved process." },
      { title: "Run first-session checks", body: "Inside the remote desktop, confirm hostname, Windows edition/build, architecture, clock, available memory and disk volumes. Compare the result with the VPS order. Do not change time zone, firewall policy or RDP settings just to make the machine resemble your local workstation." },
      { title: "Generate a read-only health report", body: "Run Get-VpsWindowsHealth.ps1 inside the VPS session. It collects OS and hardware information, disk capacity, firewall profile state, Remote Desktop service/listener status, common pending-reboot indicators and up to 20 recent System errors. It writes local text and JSON reports and makes no system changes." },
      { title: "Prepare the trading workstation carefully", body: "Install only vendor-sourced software that supports the selected Windows Server edition. Verify publisher information, test with a demo environment, review application logs and test reconnect/restart behaviour. A VPS does not guarantee broker execution speed, uptime or trading outcomes." },
      { title: "Maintain and troubleshoot the instance", body: "Review updates, disk capacity, CPU/memory pressure, firewall profiles, login activity and backup status on a schedule. Before rebooting, pause activity through the platform's supported controls, confirm recovery access and test the application after restart. Use the full guide's troubleshooting matrix before changing security settings." }
    ],
    checks: [
      "Use the actual host, port and username from the current VPS instance details.",
      "Verify server identity before submitting credentials after a certificate warning.",
      "Keep passwords and tokens out of scripts, CMD files and RDP profiles.",
      "Do not disable Windows Firewall or weaken Network Level Authentication as a generic fix.",
      "Review and redact health reports before sharing them with support.",
      "Test backup restoration and application recovery instead of assuming they work."
    ],
    previous: "windows-remote-desktop",
    next: "linux-ssh",
    downloads: [
      { label: "PowerShell — RDP connectivity test", href: "/vps/windows/Test-VpsRdpConnectivity.ps1", description: "Run locally to resolve a host and test the provider-assigned TCP port." },
      { label: "CMD — RDP connectivity launcher", href: "/vps/windows/Test-VpsRdpConnectivity.cmd", description: "Command Prompt wrapper for the connectivity test." },
      { label: "PowerShell — RDP profile generator", href: "/vps/windows/New-VpsRdpFile.ps1", description: "Creates a local RDP profile without embedding a password." },
      { label: "PowerShell — Windows health report", href: "/vps/windows/Get-VpsWindowsHealth.ps1", description: "Run inside the VPS to create a read-only text and JSON health snapshot." },
      { label: "CMD — Windows health report launcher", href: "/vps/windows/Get-VpsWindowsHealth.cmd", description: "Command Prompt wrapper for the remote health report." },
      { label: "Full detailed documentation (Markdown)", href: "/vps/windows/VPS_WINDOWS_POWERSHELL_GUIDE.md", description: "Complete procedures, examples, maintenance schedule, troubleshooting and security boundaries." }
    ]
  },
  "linux-ssh": {
    title: "Connect to your Linux VPS from Linux",
    summary: "A complete SSH workflow for Ubuntu, Debian, Fedora and other Linux workstations. Prepare a protected SSH key, verify the server fingerprint, run a safe local connectivity preflight and maintain a recoverable session.",
    platform: "Linux workstation · OpenSSH · Linux VPS",
    steps: [
      { title: "Confirm the VPS is provisioned", body: "Open the VPS order in your Varban account. Confirm the instance is active and copy its exact public IP or hostname, SSH port, assigned username and any supplied host fingerprint. Do not use sample IP addresses from documentation." },
      { title: "Open a terminal and check OpenSSH", body: "Most desktop Linux distributions include the OpenSSH client. Run ssh -V. If the command is missing, install the openssh-client package using your distribution's trusted package manager; do not install an SSH server on your workstation just to connect out." },
      { title: "Create a dedicated key pair", body: "Run ssh-keygen -t ed25519 -a 64 -f ~/.ssh/varban-vps -C varban-vps. Protect the private key with a passphrase. Keep the private key on your workstation and provide only the .pub public key through the VPS provider's approved key-installation method." },
      { title: "Set private-key permissions", body: "Run chmod 700 ~/.ssh and chmod 600 ~/.ssh/varban-vps. SSH may refuse to use a private key if it is readable by other local users. Never paste the private key into support tickets, chat or a browser form." },
      { title: "Verify the host fingerprint", body: "Obtain the SSH host-key fingerprint from the provider through a trusted account channel. On first connection, compare the fingerprint shown by SSH with that trusted value before accepting it. If a previously trusted fingerprint changes unexpectedly, stop and verify with support; do not delete known_hosts as a routine workaround." },
      { title: "Run the local preflight script", body: "Download the Varban helper and run it from your local Linux workstation. It checks DNS and TCP reachability when supported, validates the arguments, applies restrictive permissions to the selected private key and then starts SSH. It does not alter the remote server." },
      { title: "Connect with the correct account", body: "Use the username assigned to your instance. Specify the provider's SSH port if it is not 22. The script prompts through the normal OpenSSH host verification and authentication flow; it never stores or transmits your password." },
      { title: "Use safe session practices", body: "Use sudo only for tasks that require administrative privileges. Prefer tmux or screen for long-running terminal sessions if installed and approved. Do not run unreviewed curl-to-shell commands, disable the firewall, or change SSH daemon settings without a recovery path." },
      { title: "Apply updates and check health", body: "Use the package manager appropriate to the distribution (for example apt, dnf or zypper). Review proposed changes before confirming, schedule required reboots and check disk space, memory, service state and system logs after maintenance." },
      { title: "Close and recover access safely", body: "Exit the shell with exit. Keep a second administrator key or provider console recovery method available before changing authorized_keys, SSH configuration or firewall rules. If access fails, preserve the current session until the replacement path has been tested." }
    ],
    checks: ["Use a dedicated Ed25519 key protected by a passphrase.", "Verify the server fingerprint against a trusted provider record.", "Keep the private key local; share only the public key.", "Use least-privilege accounts and sudo only when required.", "Keep SSH exposed only to required trusted networks where possible.", "Test a second recovery route before changing SSH or firewall configuration."],
    commands: [
      { title: "Copy the complete Linux helper script", code: "#!/usr/bin/env bash\n# Skydale Global Market VPS SSH preflight and connection helper.\n# This script runs locally and does not change server configuration.\nset -Eeuo pipefail\nusage() {\n  echo \"Usage: $0 <username> <host-or-ip> [port] [private-key-path]\" >&2\n  echo \"Example: $0 vmadmin 203.0.113.10 22 ~/.ssh/varban-vps\" >&2\n}\n[[ $# -ge 2 && $# -le 4 ]] || { usage; exit 2; }\nUSER_NAME=\"$1\"; HOST=\"$2\"; PORT=\"${3:-22}\"; KEY_PATH=\"${4:-}\"\n[[ \"$USER_NAME\" =~ ^[a-zA-Z0-9._-]+$ ]] || { echo \"Invalid username format.\" >&2; exit 2; }\nif [[ \"$HOST\" == *:* ]]; then\n  [[ \"$HOST\" =~ ^[0-9a-fA-F:.]+$ ]] || { echo \"Invalid IPv6 address.\" >&2; exit 2; }\n  IPV6=1\nelse\n  [[ \"$HOST\" =~ ^[a-zA-Z0-9.-]+$ ]] || { echo \"Use a DNS hostname, IPv4 address or bare IPv6 address without a scheme.\" >&2; exit 2; }\n  IPV6=0\nfi\n[[ \"$PORT\" =~ ^[0-9]+$ ]] && (( PORT >= 1 && PORT <= 65535 )) || { echo \"Port must be between 1 and 65535.\" >&2; exit 2; }\nif [[ -n \"$KEY_PATH\" ]]; then\n  KEY_PATH=\"${KEY_PATH/#\\~/$HOME}\"\n  [[ -f \"$KEY_PATH\" ]] || { echo \"Private key file not found: $KEY_PATH\" >&2; exit 3; }\n  chmod 600 \"$KEY_PATH\"\nfi\necho \"Checking DNS for $HOST...\"\nif command -v getent >/dev/null 2>&1; then getent ahosts \"$HOST\" | head -n 3 || true\nelif command -v nslookup >/dev/null 2>&1; then nslookup \"$HOST\" || true\nelse echo \"No getent/nslookup utility found; SSH will perform name resolution.\"; fi\necho \"Checking TCP port $PORT...\"\nif command -v nc >/dev/null 2>&1; then\n  nc -vz -w 5 \"$HOST\" \"$PORT\"\nelif [[ \"$IPV6\" -eq 0 ]] && command -v timeout >/dev/null 2>&1; then\n  timeout 5 bash -c \":</dev/tcp/$HOST/$PORT\"\nelse\n  echo \"Install netcat (nc) for a separate TCP preflight; continuing to SSH.\"\nfi\nSSH_ARGS=(-p \"$PORT\" -o ConnectTimeout=10 -o ServerAliveInterval=30 -o ServerAliveCountMax=3)\n[[ \"$IPV6\" -eq 1 ]] && SSH_ARGS+=(-6)\n[[ -n \"$KEY_PATH\" ]] && SSH_ARGS+=(-i \"$KEY_PATH\" -o IdentitiesOnly=yes)\necho \"Connecting. Verify the SSH host fingerprint against your provider's trusted record.\"\nexec ssh \"${SSH_ARGS[@]}\" \"$USER_NAME@$HOST\"" },
      { title: "Create a dedicated SSH key", code: "ssh-keygen -t ed25519 -a 64 -f ~/.ssh/varban-vps -C varban-vps\nchmod 700 ~/.ssh\nchmod 600 ~/.ssh/varban-vps" },
      { title: "Download and inspect the Linux helper (curl)", code: "curl -fLO https://varbanmarkets.com/vps/linux/varban-vps-connect.sh\nchmod 700 varban-vps-connect.sh\nbash -n varban-vps-connect.sh\nsed -n '1,220p' varban-vps-connect.sh" },
      { title: "Understand the curl flags", code: "curl -fLO https://varbanmarkets.com/vps/linux/varban-vps-connect.sh\n# -f: fail on HTTP 4xx/5xx; -L: follow redirects; -O: save using the remote filename\nls -l varban-vps-connect.sh\nfile varban-vps-connect.sh" },
      { title: "Run the helper", code: "./varban-vps-connect.sh YOUR_USERNAME YOUR_SERVER_IP 22 ~/.ssh/varban-vps" },
      { title: "Direct OpenSSH connection", code: "ssh -i ~/.ssh/varban-vps -p 22 YOUR_USERNAME@YOUR_SERVER_IP" }
    ],
    downloads: [{ label: "Linux SSH preflight and connection helper", href: "/vps/linux/varban-vps-connect.sh", description: "Portable Bash script for local DNS/TCP checks, key permission handling and SSH connection." }],
    previous: "windows-powershell",
    next: "macos-ssh"
  },
  "macos-ssh": {
    title: "Connect to your Linux VPS from macOS",
    summary: "A dedicated macOS workflow using Terminal and OpenSSH. Configure a protected key, use macOS Keychain where appropriate, verify host identity and troubleshoot network access without weakening server security.",
    platform: "macOS · Terminal · OpenSSH · Linux VPS",
    steps: [
      { title: "Confirm the VPS connection details", body: "From your Varban VPS order, record the exact public IP or hostname, SSH port, assigned username and provider-supplied host fingerprint. Confirm the instance is active before connecting." },
      { title: "Open Terminal and check SSH", body: "Open Applications → Utilities → Terminal and run ssh -V. macOS includes the OpenSSH client. You do not need to enable Remote Login on your Mac to connect outward to a Linux VPS." },
      { title: "Generate a dedicated key", body: "Run ssh-keygen -t ed25519 -a 64 -f ~/.ssh/varban-vps -C varban-vps. Set a strong passphrase. The private key stays on your Mac; only the matching .pub file should be installed on the VPS using the provider's supported workflow." },
      { title: "Protect the key and optionally use Keychain", body: "Run chmod 700 ~/.ssh and chmod 600 ~/.ssh/varban-vps. You may add the key to the macOS SSH agent with ssh-add --apple-use-keychain ~/.ssh/varban-vps. Do not put private key contents in iCloud notes, shared folders or tickets." },
      { title: "Verify the host fingerprint", body: "Compare the fingerprint displayed by SSH on first connection with the value supplied by your provider through a trusted channel. If a known host key changes unexpectedly, stop and contact support before proceeding." },
      { title: "Download and inspect the helper", body: "Use the curl command below to download the Varban macOS helper. Inspect the script before running it. It performs local DNS/TCP checks and starts OpenSSH; it does not make server-side configuration changes." },
      { title: "Connect using Terminal", body: "Run the helper with the assigned username, real server address, SSH port and optional private-key path. Replace every placeholder. Keep the provider's port if it differs from the default 22." },
      { title: "Use a per-host SSH configuration (optional)", body: "For convenience, create a Host entry in ~/.ssh/config with HostName, User, Port, IdentityFile and IdentitiesOnly yes. Keep the file private (chmod 600 ~/.ssh/config) and avoid broad wildcard settings that silently change unrelated SSH connections." },
      { title: "Maintain the remote Linux system", body: "After login, use the distribution's package manager for security updates. Review service changes and reboot requirements, monitor disk and memory, and avoid copying commands from untrusted sources. Use sudo only for administrative tasks." },
      { title: "Disconnect and preserve recovery access", body: "Run exit to close the session. Before rotating keys, editing sshd_config or changing firewall rules, keep the current session open and test a second connection. Retain provider-console recovery access." }
    ],
    checks: ["Use a dedicated passphrase-protected Ed25519 key.", "Use macOS Keychain only to protect access to the local key.", "Verify the VPS host fingerprint before accepting it.", "Keep the SSH config and private key readable only by your account.", "Never enable Remote Login on your Mac just to connect to a VPS.", "Keep an independently tested recovery path before changing remote access."],
    commands: [
      { title: "Copy the complete macOS helper script", code: "#!/usr/bin/env bash\n# Skydale Global Market VPS SSH preflight and connection helper for macOS.\n# This script runs locally and does not change server configuration.\nset -Eeuo pipefail\nusage() {\n  echo \"Usage: $0 <username> <host-or-ip> [port] [private-key-path]\" >&2\n  echo \"Example: $0 vmadmin vps.example.net 2222 ~/.ssh/varban-vps\" >&2\n}\n[[ $# -ge 2 && $# -le 4 ]] || { usage; exit 2; }\nUSER_NAME=\"$1\"; HOST=\"$2\"; PORT=\"${3:-22}\"; KEY_PATH=\"${4:-}\"\n[[ \"$USER_NAME\" =~ ^[a-zA-Z0-9._-]+$ ]] || { echo \"Invalid username format.\" >&2; exit 2; }\nif [[ \"$HOST\" == *:* ]]; then\n  [[ \"$HOST\" =~ ^[0-9a-fA-F:.]+$ ]] || { echo \"Invalid IPv6 address.\" >&2; exit 2; }\n  IPV6=1\nelse\n  [[ \"$HOST\" =~ ^[a-zA-Z0-9.-]+$ ]] || { echo \"Use a DNS hostname, IPv4 address or bare IPv6 address without a scheme.\" >&2; exit 2; }\n  IPV6=0\nfi\n[[ \"$PORT\" =~ ^[0-9]+$ ]] && (( PORT >= 1 && PORT <= 65535 )) || { echo \"Port must be between 1 and 65535.\" >&2; exit 2; }\nif [[ -n \"$KEY_PATH\" ]]; then\n  KEY_PATH=\"${KEY_PATH/#\\~/$HOME}\"\n  [[ -f \"$KEY_PATH\" ]] || { echo \"Private key file not found: $KEY_PATH\" >&2; exit 3; }\n  chmod 600 \"$KEY_PATH\"\nfi\necho \"Checking DNS for $HOST...\"\nif command -v dscacheutil >/dev/null 2>&1; then dscacheutil -q host -a name \"$HOST\" | head -n 8 || true\nelif command -v nslookup >/dev/null 2>&1; then nslookup \"$HOST\" || true; fi\necho \"Checking TCP port $PORT...\"\nif command -v nc >/dev/null 2>&1; then nc -vz -G 5 \"$HOST\" \"$PORT\"\nelse echo \"macOS netcat not found; SSH will perform the connection test.\"; fi\nSSH_ARGS=(-p \"$PORT\" -o ConnectTimeout=10 -o ServerAliveInterval=30 -o ServerAliveCountMax=3)\n[[ \"$IPV6\" -eq 1 ]] && SSH_ARGS+=(-6)\n[[ -n \"$KEY_PATH\" ]] && SSH_ARGS+=(-i \"$KEY_PATH\" -o IdentitiesOnly=yes)\necho \"Connecting. Verify the SSH host fingerprint against your provider's trusted record.\"\nexec ssh \"${SSH_ARGS[@]}\" \"$USER_NAME@$HOST\"" },
      { title: "Create a dedicated SSH key", code: "ssh-keygen -t ed25519 -a 64 -f ~/.ssh/varban-vps -C varban-vps\nchmod 700 ~/.ssh\nchmod 600 ~/.ssh/varban-vps" },
      { title: "Add the key to macOS Keychain (optional)", code: "ssh-add --apple-use-keychain ~/.ssh/varban-vps" },
      { title: "Download and inspect the macOS helper (curl)", code: "curl -fLO https://varbanmarkets.com/vps/macos/varban-vps-connect.sh\nchmod 700 varban-vps-connect.sh\nbash -n varban-vps-connect.sh\nsed -n '1,220p' varban-vps-connect.sh" },
      { title: "Understand the curl flags", code: "curl -fLO https://varbanmarkets.com/vps/macos/varban-vps-connect.sh\n# -f: fail on HTTP 4xx/5xx; -L: follow redirects; -O: save using the remote filename\nls -l varban-vps-connect.sh\nfile varban-vps-connect.sh" },
      { title: "Run the helper", code: "./varban-vps-connect.sh YOUR_USERNAME YOUR_SERVER_IP 22 ~/.ssh/varban-vps" },
      { title: "Optional ~/.ssh/config entry", code: "Host varban-vps\n  HostName YOUR_SERVER_IP\n  User YOUR_USERNAME\n  Port 22\n  IdentityFile ~/.ssh/varban-vps\n  IdentitiesOnly yes\n  AddKeysToAgent yes\n  UseKeychain yes\n\nchmod 600 ~/.ssh/config\nssh varban-vps" }
    ],
    downloads: [{ label: "macOS SSH preflight and connection helper", href: "/vps/macos/varban-vps-connect.sh", description: "macOS-specific Bash helper using the built-in OpenSSH client and netcat options." }],
    previous: "linux-ssh",
    next: "windows-ssh"
  },
  "windows-ssh": {
    title: "Connect from Windows to a Linux VPS with SSH",
    summary: "Use Windows Terminal and the built-in OpenSSH client to connect to a Linux VPS. Protect your private key, verify the host fingerprint and keep a tested recovery route.",
    platform: "Windows workstation · OpenSSH · Linux VPS",
    steps: [
      { title: "Collect the VPS connection details", body: "Confirm the Linux instance is active. Record the public IP or hostname, SSH port, assigned Linux username and provider-issued host-key fingerprint. Do not use sample addresses." },
      { title: "Open Windows Terminal", body: "Open Windows Terminal or PowerShell and run ssh -V. Current Windows versions include the OpenSSH client. If unavailable, add the OpenSSH Client optional feature through Windows Settings." },
      { title: "Generate a dedicated Ed25519 key", body: "Run ssh-keygen -t ed25519 -a 64 -f $HOME\\.ssh\\varban-vps -C varban-vps. Set a strong passphrase. Keep the private key on this Windows workstation and upload only the .pub file using the provider's approved method." },
      { title: "Protect the private key", body: "Restrict access to the private key to your Windows user account. Do not place it in a shared folder, OneDrive shared directory or support ticket. Use Windows OpenSSH ACL guidance if SSH reports that key permissions are too open." },
      { title: "Verify the server host key", body: "On first connection, compare the fingerprint shown by OpenSSH with the value obtained from the provider through a trusted account channel. If a previously trusted host key changes unexpectedly, stop and verify the rebuild or identity change with support." },
      { title: "Connect using OpenSSH", body: "Run ssh -i $HOME\\.ssh\\varban-vps -p 22 YOUR_USERNAME@YOUR_SERVER_IP, replacing every placeholder with the instance values. Add -6 for an IPv6 target if required. Use the normal OpenSSH host verification and authentication prompts." },
      { title: "Use a Windows SSH config entry", body: "Optionally add a Host entry to $HOME\\.ssh\\config with HostName, User, Port, IdentityFile and IdentitiesOnly yes. Keep the configuration private and verify the effective settings with ssh -G varban-vps." },
      { title: "Maintain and recover access", body: "Use least-privilege accounts and sudo only when required. Keep the current session open while rotating keys or changing SSH/firewall configuration, then test a second connection and preserve provider-console recovery access." }
    ],
    checks: ["Verify the SSH fingerprint using a trusted provider source.", "Keep the private key on the local workstation and share only the public key.", "Use the exact username and port issued for the instance.", "Test a second connection before changing authorized_keys or firewall rules."],
    commands: [
      { title: "Create a protected SSH key", code: "ssh-keygen -t ed25519 -a 64 -f $HOME\\.ssh\\varban-vps -C varban-vps" },
      { title: "Connect to the Linux VPS", code: "ssh -i $HOME\\.ssh\\varban-vps -p 22 YOUR_USERNAME@YOUR_SERVER_IP" },
      { title: "Inspect effective SSH configuration", code: "ssh -G varban-vps | Select-String '^(hostname|user|port|identityfile) '" }
    ],
    previous: "macos-ssh",
    next: "linux-rdp"
  },
  "linux-rdp": {
    title: "Connect from Linux to a Windows VPS",
    summary: "Use a supported Remote Desktop client on your Linux workstation to reach a Windows Server VPS without weakening server-side security.",
    platform: "Linux workstation · RDP client · Windows Server",
    steps: [
      { title: "Confirm Windows VPS readiness", body: "Collect the provider-issued hostname or IP, RDP port, assigned username and server status. Confirm the Windows image is ready and that the provider has enabled the required remote access." },
      { title: "Install a trusted RDP client", body: "Use your distribution's trusted package manager to install a maintained Remote Desktop client such as Remmina or FreeRDP. Verify package origin and avoid third-party binaries." },
      { title: "Test the RDP TCP port", body: "Use nc -vz YOUR_SERVER_IP 3389 or your provider-assigned port. A reachable TCP port does not prove that credentials, NLA, certificate validation or the Windows session host will work." },
      { title: "Verify server identity", body: "Compare certificate details and server identity with information supplied by your provider. Do not automatically accept a changed certificate on a previously trusted server." },
      { title: "Connect with minimum redirection", body: "Enter the exact host, port and assigned username. Leave clipboard, local disk, printer and device redirection disabled unless a specific workflow requires it and you understand the data-transfer risk." },
      { title: "Sign in and secure the session", body: "Enter the initial credential only in the client credential prompt. Change a temporary password using the provider-approved process. Do not save credentials on a shared workstation." },
      { title: "Troubleshoot without disabling security", body: "If the connection fails, check the address, provider status, local network and upstream allowlist. Ask support to inspect RDP service and NLA settings rather than disabling firewalls or weakening authentication." },
      { title: "Disconnect and retain recovery access", body: "Disconnect or sign out according to your operational need. Keep provider-console access available and confirm how the remote trading application behaves after a disconnect or restart." }
    ],
    checks: ["Install the RDP client from your distribution's trusted repository.", "Verify certificate identity before entering credentials.", "Keep device and drive redirection disabled by default.", "Never disable the host firewall to troubleshoot a client connection."],
    commands: [
      { title: "Test the RDP port", code: "nc -vz YOUR_SERVER_IP 3389" },
      { title: "Launch FreeRDP", code: "xfreerdp /v:YOUR_SERVER_IP:3389 /u:YOUR_USERNAME /dynamic-resolution" }
    ],
    previous: "windows-ssh",
    next: "macos-rdp"
  },
  "macos-rdp": {
    title: "Connect from macOS to a Windows VPS",
    summary: "Use Microsoft's supported Remote Desktop client on macOS to connect to a Windows Server VPS, verify the target and keep credentials and local files protected.",
    platform: "macOS · Microsoft Windows App · Windows Server",
    steps: [
      { title: "Confirm Windows VPS connection details", body: "From the authenticated VPS order, record the exact public IP or hostname, RDP port, assigned username and instance status. Confirm the provider has completed deployment." },
      { title: "Install Microsoft's Remote Desktop client", body: "Install the current Windows App or supported Remote Desktop client from the official Mac App Store listing. Do not use repackaged installers from file-sharing sites." },
      { title: "Add the PC connection", body: "Create a new PC entry and enter the provider-issued hostname or IP and port. Add the assigned username only; do not put the password in notes or connection labels." },
      { title: "Verify certificate and identity", body: "Review certificate warnings and confirm the server identity through provider details or support before proceeding. A changed certificate on an existing VPS must be investigated, not blindly trusted." },
      { title: "Restrict local resource sharing", body: "Leave clipboard, local folders, printers, microphones and other device redirection disabled unless a specific task requires them. Understand that enabling redirection can transfer data between your Mac and the remote server." },
      { title: "Sign in securely", body: "Enter the assigned credentials in the client prompt. Change a temporary password using the provider's approved process. Do not save credentials in a shared macOS user profile." },
      { title: "Resolve connection problems safely", body: "Check DNS, host, port, local network and provider firewall allowlists. Ask support to inspect the Windows RDP service and NLA state; do not disable firewalls or weaken authentication as a generic fix." },
      { title: "Disconnect and test recovery", body: "Disconnect without signing out only when the application is expected to remain active. Test application recovery after a controlled restart and retain the provider's console recovery method." }
    ],
    checks: ["Install the client from Apple's official App Store.", "Verify the remote server identity before submitting credentials.", "Disable local resource redirection by default.", "Retain a provider-console recovery path and test application restart behaviour."],
    commands: [
      { title: "Check DNS resolution", code: "dscacheutil -q host -a name YOUR_SERVER_HOST" },
      { title: "Test the RDP TCP port", code: "nc -vz -G 5 YOUR_SERVER_IP 3389" }
    ],
    previous: "linux-rdp",
    next: "trading-platform"
  },
  "trading-platform": {
    title: "Install and prepare a trading platform",
    summary: "Prepare a remote desktop environment for your chosen trading software. Installation steps vary by platform and broker; only download installers from the vendor's official source.",
    platform: "Windows or Linux desktop",
    steps: [
      { title: "Confirm the terminal's supported operating systems", body: "Check the platform vendor's current system requirements, supported Windows Server releases, CPU architecture and licensing. For Linux or macOS, install only a vendor-supported native client or a compatibility method explicitly documented by that vendor. Do not assume every Windows terminal is supported through Wine or a remote desktop wrapper." },
      { title: "Prepare a clean user session", body: "Use a dedicated non-shared Windows user account where the provider permits it. Apply OS updates during a maintenance window, confirm adequate disk and memory headroom, and avoid installing unrelated applications or browser extensions." },
      { title: "Download and verify the installer", body: "Download only from the official platform or broker portal. Verify the publisher in the file's digital signature and compare a published checksum when available. Do not execute installers sent through chat, unofficial mirrors or advertising pages." },
      { title: "Install and validate with a demo account", body: "Install the terminal, apply vendor updates and sign in through its official authentication flow. Start with a demo account; confirm the broker server, account type, symbols, market hours, timezone and connection state before using a live account." },
      { title: "Protect credentials and local resources", body: "Use the terminal's supported credential storage and broker MFA. Never put broker passwords, API keys, wallet seeds or recovery codes into scripts, scheduled-task arguments, startup shortcuts or plain-text files. Keep clipboard and drive redirection disabled unless needed." },
      { title: "Configure startup deliberately", body: "Use Windows Task Scheduler or the vendor's supported startup method only after documenting whether the terminal needs an interactive desktop session. Do not configure automatic login or store a plaintext password to make startup work. For Linux/macOS, use only vendor-documented service or session mechanisms." },
      { title: "Test disconnect, sign-out and reboot behaviour", body: "In a demo account, separately test an RDP disconnect, user sign-out, terminal close, Windows restart and provider maintenance reboot. Record which states preserve the terminal and which require a user login. A disconnected session is not the same as a service that starts before login." },
      { title: "Monitor and define a recovery process", body: "Observe CPU, memory, disk, network stability and terminal logs during representative usage. Document how to pause automation, reconnect, recover the terminal and contact the provider. A VPS does not guarantee broker execution speed, uptime or trading outcomes." }
    ],
    checks: ["Use a vendor-supported OS and download source.", "Verify installer publisher and checksum where available.", "Validate account type and connection on a demo account first.", "Keep broker credentials out of scripts and scheduled-task arguments.", "Test disconnect, sign-out and reboot separately.", "Document a safe pause and recovery procedure."],
    commands: [
      { title: "Verify a Windows installer signature", code: "Get-AuthenticodeSignature .\\VendorTerminalSetup.exe | Format-List Status,StatusMessage,SignerCertificate" },
      { title: "Record the installer SHA-256 hash", code: "Get-FileHash .\\VendorTerminalSetup.exe -Algorithm SHA256" },
      { title: "Inspect Linux system resources before installation", code: "uname -a\nlscpu\nfree -h\ndf -h" }
    ],
    previous: "macos-rdp",
    next: "security-maintenance"
  },
  "security-maintenance": {
    title: "Secure and maintain your VPS",
    summary: "A remote server is an internet-connected computer. Protect its management interfaces, keep software updated and maintain a tested recovery path.",
    platform: "All operating systems",
    steps: [
      { title: "Protect administrator identities", body: "Use named accounts, unique credentials, least privilege and MFA wherever supported. Avoid shared administrator logins. Store recovery codes in an approved password manager and keep a separate emergency access route." },
      { title: "Harden SSH on Linux", body: "Use passphrase-protected keys, disable password authentication only after a second key-based session has been tested, restrict SSH source networks where practical and retain provider-console recovery. Never edit sshd_config and close your only working session before validating the new configuration." },
      { title: "Harden Remote Desktop on Windows", body: "Require Network Level Authentication where supported, restrict inbound RDP at the provider firewall to trusted source IPs or VPN, use unique administrator credentials and keep Windows Firewall enabled. Do not expose RDP broadly as a convenience." },
      { title: "Review macOS workstation security", body: "Protect SSH private keys with file permissions and Keychain, keep macOS and the SSH client updated, and avoid enabling inbound Remote Login on the local Mac unless you intentionally administer that workstation." },
      { title: "Apply security updates safely", body: "Review updates from the operating-system vendor, schedule maintenance windows and understand whether a reboot is required. Remove software and services that are not needed. Do not blindly run remote install scripts or unreviewed package commands." },
      { title: "Configure and test firewall rules", body: "Allow only required inbound services and trusted source networks. Verify the effective rules from the provider console or a second session before ending the current session. Do not expose database, hypervisor or management interfaces publicly." },
      { title: "Back up and restore", body: "Back up important configuration and business data to a separate protected destination. Encrypt backups, restrict access, document retention and test restoring a sample to a separate location. A successful backup job is not proof that recovery works." },
      { title: "Respond to suspected compromise", body: "If a private key, password or recovery code may be exposed, revoke or rotate it from a trusted device, invalidate affected sessions, review account and authentication logs, preserve relevant evidence and contact the provider. Do not delete logs or continue using a suspected compromised host without an incident plan." },
      { title: "Review operations on a schedule", body: "Review login events, CPU, memory, disk, network activity, backup results and application health weekly. Reassess users and firewall allowlists monthly, and document emergency access and escalation contacts." }
    ],
    checks: ["MFA and named least-privilege administrator accounts are enabled.", "SSH and RDP are restricted to required networks.", "Firewall changes are tested from a second session.", "Backups are encrypted and a restore test has succeeded.", "Exposed credentials and keys can be revoked quickly.", "Support escalation and emergency console access are documented."],
    commands: [
      { title: "Linux — inspect listening network services", code: "sudo ss -tulpn\nsudo ufw status verbose" },
      { title: "Linux — review recent authentication events", code: "sudo journalctl -u ssh --since '24 hours ago' --no-pager" },
      { title: "Windows — inspect firewall profile state", code: "Get-NetFirewallProfile | Select-Object Name,Enabled,DefaultInboundAction,DefaultOutboundAction" },
      { title: "Windows — inspect RDP NLA policy", code: "Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server\\WinStations\\RDP-Tcp' | Select-Object UserAuthentication,PortNumber" },
      { title: "macOS — inspect SSH key permissions", code: "stat -f '%Sp %N' ~/.ssh ~/.ssh/varban-vps ~/.ssh/config 2>/dev/null" }
    ],
    previous: "trading-platform",
    next: undefined
  }
};

export function generateStaticParams() { return Object.keys(guides).map(slug => ({ slug })); }

export default async function VpsGuideDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = guides[slug];
  if (!guide) notFound();
  const totalPages = guide.steps.length + (guide.commands?.length ?? 0) + (guide.downloads?.length ?? 0) + guide.checks.length;
  const heroImage = slug === "windows-remote-desktop"
    ? placeholderImages.terminal_showcase.url
    : slug === "trading-platform"
      ? placeholderImages.mt5_hero.url
      : placeholderImages.infrastructure.url;
  const heroAlt = slug === "windows-remote-desktop"
    ? "Trading workstation with a desktop terminal on screen"
    : slug === "trading-platform"
      ? "Professional multi-monitor trading environment"
      : "Secure data-centre server infrastructure";
  return <AuthedLayout title="VPS setup guide" subtitle={guide.platform}>
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <VpsGuideProfileSummary />
      <Link href="/client/vps/guides" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#191719]"><ArrowLeft className="h-4 w-4" /> All setup guides</Link>
      <VpsPageBanner eyebrow={guide.platform} title={guide.title} description={guide.summary} image={heroImage} imageAlt={heroAlt} />
      <section className="rounded-2xl border border-[#E7E3E0] bg-white p-5 sm:p-7"><h2 className="text-lg font-bold text-[#191719]">Step-by-step instructions</h2><ol className="mt-6 space-y-6">{guide.steps.map((step, index) => <li key={step.title} className="flex gap-4"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D8E4FF] bg-[#F5F8FF] text-sm font-bold text-[#F36B0B]">{index + 1}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-[#191719]">{step.title}</h3><span className="text-[10px] font-semibold uppercase tracking-wider text-[#777477]">Page {index + 1} of {totalPages}</span></div><p className="mt-1 text-sm leading-6 text-[#777477]">{step.body}</p></div></li>)}</ol></section>
      {guide.commands && <section className="space-y-4 rounded-2xl border border-[#E7E3E0] bg-white p-5 sm:p-6"><div><h2 className="font-bold text-[#191719]">Copy-ready commands and scripts</h2><p className="mt-2 text-sm leading-6 text-[#777477]">Copy commands or the complete helper script directly. Replace every uppercase placeholder with the real values from your VPS order. Review scripts before executing them.</p></div><div className="space-y-4">{guide.commands.map((command, index) => <div key={command.title} className="space-y-2"><p className="text-[10px] font-semibold uppercase tracking-wider text-[#777477]">Page {guide.steps.length + index + 1} of {totalPages}</p><CopyCodeBlock title={command.title} code={command.code} /></div>)}</div></section>}
      {guide.downloads && <section className="rounded-2xl border border-[#E7E3E0] bg-white p-5 sm:p-6"><h2 className="font-bold text-[#191719]">Scripts and full documentation</h2><p className="mt-2 text-sm leading-6 text-[#777477]">Download the files you need. Keep each CMD launcher beside its matching PowerShell script, and read the full guide before running anything on a production server.</p><div className="mt-4 divide-y divide-[#E7EFE8]">{guide.downloads.map((item, index) => <div key={item.href} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#777477]">Page {guide.steps.length + (guide.commands?.length ?? 0) + index + 1} of {totalPages}</p><p className="text-sm font-semibold text-[#191719]">{item.label}</p><p className="mt-1 text-xs leading-5 text-[#777477]">{item.description}</p></div><a href={item.href} download className="inline-flex min-h-10 shrink-0 items-center justify-center border border-[#E7E3E0] px-3 text-xs font-semibold text-[#191719] hover:bg-[#F7FBF7]">Download file</a></div>)}</div></section>}
      <section className="rounded-2xl border border-[#D8E4FF] bg-[#F5F8FF] p-5 sm:p-6"><h2 className="font-bold text-[#191719]">Final verification checklist</h2><ul className="mt-4 space-y-3">{guide.checks.map((check, index) => <li key={check} className="flex gap-3 text-sm leading-6 text-[#191719]"><span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-[#777477]">Page {guide.steps.length + (guide.commands?.length ?? 0) + (guide.downloads?.length ?? 0) + index + 1} of {totalPages}</span><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#F36B0B]" /><span>{check}</span></li>)}</ul></section>
      <div className="flex flex-col gap-3 sm:flex-row">{guide.previous && <Link href={"/client/vps/guides/" + guide.previous} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#E7E3E0] bg-white px-5 py-3 text-sm font-semibold text-[#191719]"><ArrowLeft className="h-4 w-4" /> Previous guide</Link>}{guide.next ? <Link href={"/client/vps/guides/" + guide.next} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#F36B0B] px-5 py-3 text-sm font-semibold text-white">Next guide <ArrowRight className="h-4 w-4" /></Link> : <Link href="/client/vps/guides" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#F36B0B] px-5 py-3 text-sm font-semibold text-white">All guides <ArrowRight className="h-4 w-4" /></Link>}<Link href="/client/vps/setup" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#E7E3E0] bg-white px-5 py-3 text-sm font-semibold text-[#191719]">Back to server configuration</Link></div>
    </div>
  </AuthedLayout>;
}
