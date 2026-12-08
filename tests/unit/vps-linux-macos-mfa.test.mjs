import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const guideIndex = readFileSync("src/app/client/vps/guides/page.tsx", "utf8");
const guideDetail = readFileSync("src/app/client/vps/guides/[slug]/page.tsx", "utf8");
const copyBlock = readFileSync("src/components/vps/CopyCodeBlock.tsx", "utf8");
const profileSummary = readFileSync("src/components/vps/VpsGuideProfileSummary.tsx", "utf8");
const linuxScript = readFileSync("public/vps/linux/varban-vps-connect.sh", "utf8");
const macScript = readFileSync("public/vps/macos/varban-vps-connect.sh", "utf8");
const windowsCmd = readFileSync("public/vps/windows/Test-VpsRdpConnectivity.cmd", "utf8");
const windowsRdpTest = readFileSync("public/vps/windows/Test-VpsRdpConnectivity.ps1", "utf8");
const windowsRdpProfile = readFileSync("public/vps/windows/New-VpsRdpFile.ps1", "utf8");
const windowsHealth = readFileSync("public/vps/windows/Get-VpsWindowsHealth.ps1", "utf8");
const mfa = readFileSync("src/components/account/TotpMfaManager.tsx", "utf8");
const security = readFileSync("src/components/account/SecurityTab.tsx", "utf8");
const login = readFileSync("src/app/login/page.tsx", "utf8");

test("VPS guide index exposes distinct Linux and macOS guides and the signed-in profile image", () => {
  assert.match(guideIndex, /slug: "linux-ssh"/);
  assert.match(guideIndex, /slug: "macos-ssh"/);
  assert.match(guideIndex, /VpsGuideProfileSummary/);
  assert.match(profileSummary, /ProfileAvatar/);
  assert.match(profileSummary, /profile\?\.profile\?\.fullName/);
});

test("all workstation-to-server guide routes exist and pagination spans every content section", () => {
  for (const slug of ["windows-remote-desktop", "windows-powershell", "linux-ssh", "macos-ssh", "windows-ssh", "linux-rdp", "macos-rdp", "trading-platform", "security-maintenance"]) {
    assert.match(guideDetail, new RegExp('"' + slug + '":'));
  }
  for (const slug of ["windows-ssh", "linux-rdp", "macos-rdp"]) assert.match(guideIndex, new RegExp('slug: "' + slug + '"'));
  assert.match(guideDetail, /Page \{index \+ 1\} of \{totalPages\}/);
  assert.match(guideDetail, /guide\.commands\?\.length/);
  assert.match(guideDetail, /guide\.downloads\?\.length/);
  assert.match(guideDetail, /Final verification checklist/);
  assert.match(guideDetail, /Page \{guide\.steps\.length \+ \(guide\.commands\?\.length/);
  assert.match(guideDetail, /<CopyCodeBlock/);
});

test("copy controls provide Clipboard API, fallback and visible failure feedback", () => {
  assert.match(copyBlock, /navigator\.clipboard\?\.writeText/);
  assert.match(copyBlock, /document\.execCommand\("copy"\)/);
  assert.match(copyBlock, /Clipboard access was blocked/);
  assert.match(copyBlock, /aria-live="polite"/);
});

test("Linux and macOS SSH helpers validate inputs, support IPv6 and avoid remote configuration changes", () => {
  for (const script of [linuxScript, macScript]) {
    assert.match(script, /set -Eeuo pipefail/);
    assert.match(script, /chmod 600/);
    assert.match(script, /exec ssh/);
    assert.match(script, /IPV6=1/);
    assert.match(script, /SSH_ARGS\+=\(-6\)/);
    assert.doesNotMatch(script, /curl.*\|.*sh|systemctl|ufw|iptables|sshd_config/);
  }
  assert.match(linuxScript, /IPV6.*command -v timeout/);
});

test("Windows CMD launcher avoids interpolating user input into a command string", () => {
  assert.match(windowsCmd, /set \/p "VARBAN_SERVER=/);
  assert.match(windowsCmd, /set \/p "VARBAN_PORT=/);
  assert.doesNotMatch(windowsCmd, /%~1|%~2/);
  assert.match(windowsCmd, /Test-VpsRdpConnectivity\.ps1/);
  assert.match(windowsRdpTest, /TryParse/);
  assert.match(windowsRdpTest, /PortNumber/);
});

test("Windows RDP utilities require assigned username and inspect the configured listener port", () => {
  assert.match(windowsRdpProfile, /\[Parameter\(Mandatory=\$true\)\].*\[string\]\$Username/s);
  assert.match(windowsRdpProfile, /IPAddress\]::TryParse/);
  assert.match(windowsHealth, /WinStations\\RDP-Tcp/);
  assert.match(windowsHealth, /LocalPort \$rdpPort/);
});

test("Windows Markdown guide is published at the customer download path", () => {
  const publicGuide = readFileSync("public/vps/windows/VPS_WINDOWS_POWERSHELL_GUIDE.md", "utf8");
  assert.match(guideDetail, /VPS_WINDOWS_POWERSHELL_GUIDE\.md/);
  assert.match(publicGuide, /## 16\. Escalation information/);
  assert.match(publicGuide, /prompts for the server host and port|CMD launcher/i);
});

test("account security uses real Firebase TOTP enrollment instead of a Firestore preference flag", () => {
  assert.match(security, /<TotpMfaManager \/>/);
  assert.match(mfa, /TotpMultiFactorGenerator\.generateSecret/);
  assert.match(mfa, /TotpMultiFactorGenerator\.assertionForEnrollment/);
  assert.match(mfa, /multiFactor\(user\)\.enroll/);
  assert.match(mfa, /multiFactor\(user\)\.unenroll/);
  assert.match(mfa, /reauthenticateWithCredential|reauthenticateWithPopup/);
  assert.doesNotMatch(security, /preferences:\s*\{\s*mfaEnabled/);
});

test("email and Google sign-in both handle Firebase multi-factor challenges", () => {
  assert.match(login, /getMultiFactorResolver/);
  assert.match(login, /auth\/multi-factor-auth-required/);
  assert.match(login, /TotpMultiFactorGenerator\.assertionForSignIn/);
  assert.match(login, /captureMfaChallenge\(err\)/);
});


test("copyable Linux and macOS scripts match the downloadable source files", () => {
  assert.ok(guideDetail.includes(JSON.stringify(linuxScript.trimEnd())));
  assert.ok(guideDetail.includes(JSON.stringify(macScript.trimEnd())));
  assert.match(guideDetail, /-f: fail on HTTP 4xx\/5xx; -L: follow redirects; -O: save using the remote filename/);
  assert.match(guideDetail, /bash -n varban-vps-connect\.sh/);
});
