import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const css = read("../../src/app/globals.css");
const rootLayout = read("../../src/app/layout.tsx");
const authedLayout = read("../../src/components/layout/AuthedLayout.tsx");
const publicViewport = read("../../src/components/layout/PublicPageViewport.tsx");
const navbar = read("../../src/components/layout/Navbar.tsx");
const cookieConsent = read("../../src/components/layout/CookieConsent.tsx");
const landing = read("../../src/app/LandingClient.tsx");
const heroVisual = read("../../src/components/marketing/MarketHeroVisual.tsx");
const register = read("../../src/app/register/RegisterClient.tsx");
const login = read("../../src/app/login/page.tsx");
const signInSuccess = read("../../src/app/sign-in-success/page.tsx");
const recovery = read("../../src/app/forgot-password/page.tsx");
const standardTerminal = read("../../src/app/client/terminal/page.tsx");
const derivedTerminal = read("../../src/app/client/derived-terminal/page.tsx");

test("global document supports dynamic mobile browser viewport sizing", () => {
  assert.match(css, /min-height:\s*100dvh/);
  assert.match(css, /-webkit-text-size-adjust:\s*100%/);
  assert.match(css, /overflow-x:\s*(?:clip|hidden)/);
});

test("public pages scroll with the native document instead of a nested viewport", () => {
  assert.match(rootLayout, /<body className="[^"]*min-h-dvh/);
  assert.doesNotMatch(rootLayout, /<body[^>]*overflow-hidden/);
  assert.match(rootLayout, /<PublicPageViewport>[\s\S]*?<main[\s\S]*?<SiteChrome position="footer" \/>[\s\S]*?<\/PublicPageViewport>/);
  assert.match(publicViewport, /data-public-page-scroll/);
  assert.match(publicViewport, /isAlwaysWorkspaceRoute/);
  assert.match(publicViewport, /isAdaptiveWorkspaceRoute/);
  assert.match(publicViewport, /isAuthRoute/);
  assert.match(navbar, /if \(isStrict\) return null;/);
  assert.doesNotMatch(navbar, /AUTH_PATHS|isAuthPage/);
  assert.doesNotMatch(css, /html\s*\{[^}]*overflow:\s*hidden/);
  assert.doesNotMatch(css, /body\s*\{[^}]*overflow:\s*hidden/);
  assert.match(css, /body \{[\s\S]*?min-height:\s*100dvh[\s\S]*?overflow-y:\s*visible/);
  assert.match(css, /body \{[^}]*overflow-y:\s*visible/);
  assert.doesNotMatch(css, /body\s*\{[^}]*overflow-y:\s*(?:auto|scroll)/);
  assert.match(css, /\.public-page-viewport \{[\s\S]*?overflow:\s*visible/);
  assert.match(css, /\.public-page-viewport \{[\s\S]*?touch-action:\s*auto/);
  assert.match(css, /\.public-page-viewport--full \{[\s\S]*?height:\s*auto[\s\S]*?overflow:\s*visible/);
  assert.match(css, /html, body \{ touch-action: auto; \}/);
  assert.match(css, /\.public-page-viewport--full[\s\S]*?touch-action: auto/);
  assert.doesNotMatch(css, /\.public-page-viewport \{[^}]*overflow-y:\s*(?:auto|scroll)/);
  assert.ok(css.includes("main {\n  min-width: 0;") || /main \{\s*min-width:\s*0/.test(css));
});

test("mobile landing overlays and hero effects preserve touch scrolling", () => {
  assert.match(cookieConsent, /bottom-\[env\(safe-area-inset-bottom\)\]/);
  assert.match(cookieConsent, /max-h-\[min\(70dvh,calc\(100dvh-env\(safe-area-inset-top\)-env\(safe-area-inset-bottom\)-1\.5rem\)\)\]/);
  assert.match(cookieConsent, /touch-pan-y overflow-x-hidden overflow-y-auto overscroll-y-auto/);
  assert.doesNotMatch(cookieConsent, /pointer-events-auto[^\"]*overflow-hidden/);
  assert.match(landing, /MarketHeroVisual/);
  assert.doesNotMatch(landing, /preventDefault\(|onTouchMove|onWheel/);
  assert.match(heroVisual, /if \(entry\.isIntersecting\) setHasEntered\(true\)/);
  assert.match(heroVisual, /data-entered=\{hasEntered\}/);
  assert.match(css, /@media \(max-width: 767px\)[\s\S]*?market-hero-visual\[data-active="true"\][\s\S]*?animation: none/);
  assert.match(css, /@media \(max-width: 1024px\) and \(max-height: 480px\)[\s\S]*?\.cookie-consent-panel[^\n]*60dvh[\s\S]*?\.cookie-consent-description/);
  assert.match(css, /html \{[^}]*overflow-x:\s*clip;[^}]*overflow-y:\s*auto;/);
});

test("authenticated workspace owns a touch-scrollable vertical content region", () => {
  assert.match(authedLayout, /h-\[100dvh\]/);
  assert.match(authedLayout, /min-h-0 min-w-0 flex-1/);
  assert.match(authedLayout, /overflow-x-hidden overflow-y-auto/);
  assert.match(authedLayout, /overscroll-y-contain/);
  assert.match(authedLayout, /touch-pan-y/);
  assert.match(authedLayout, /data-workspace-content/);
});

test("registration page grows inside the native document scroll flow", () => {
  assert.match(publicViewport, /public-page-viewport--full/);
  assert.match(register, /relative flex min-h-full w-full min-w-0 flex-col overflow-x-clip/);
  assert.doesNotMatch(register, /overflow-y-auto|overscroll-y-contain/);
  assert.match(register, /items-center justify-start/);
});

test("registration is a form-only layout with no promotional image panel", () => {
  assert.match(register, /Registration is intentionally form-only/);
  assert.match(register, /max-w-2xl/);
  assert.doesNotMatch(register, /<aside|\/assets\/laptop\.png|registerHero|registerSubtitle|InstitutionalGlobe/);
});

test("login and password recovery use the full-height public scroll viewport", () => {
  assert.match(publicViewport, /public-page-viewport--full/);
  assert.match(login, /min-h-full w-full items-center/);
  assert.match(login, /items-center/);
  assert.match(login, /px-3 py-6 sm:px-4 sm:py-10/);
  assert.match(login, /overflow-x-clip/);
  assert.doesNotMatch(login, /overflow-x-hidden|overscroll-y-contain/);
  assert.match(recovery, /min-h-\[calc\(100dvh-5rem\)\]/);
  assert.match(recovery, /items-start/);
  assert.match(recovery, /overflow-x-clip/);
  assert.doesNotMatch(recovery, /overflow-x-hidden|overflow-y-auto|overscroll-y-contain/);
});

test("standard and derived trading terminals use dynamic viewport height", () => {
  assert.match(standardTerminal, /h-\[100dvh\] min-h-0/);
  assert.match(derivedTerminal, /h-\[100dvh\] min-h-0/);
});

test("dialogs and overlays have bounded height and internal vertical scrolling", () => {
  assert.match(css, /max-height:\s*calc\(100dvh\s*-\s*1\.5rem\)/);
  assert.match(css, /overflow-y:\s*auto/);
  assert.match(css, /overscroll-behavior:\s*contain/);
  assert.match(css, /\[role="dialog"\]/);
  assert.match(css, /\[aria-modal="true"\]/);
});

test("responsive browser suite covers mobile, tablet and desktop widths", () => {
  const responsive = read("../responsive/workspace-responsive.spec.cjs");
  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    assert.match(responsive, new RegExp(`width:\\s*${width}\\b`));
  }
  assert.match(responsive, /horizontalOverflow/);
  assert.match(responsive, /protectedRoutes/);
  assert.match(responsive, /publicRoutes/);
});


test("sign-in success confirmation is a dedicated authenticated page outside the login form", () => {
  assert.ok(login.includes('router.replace("/sign-in-success")'));
  assert.ok(!login.includes("Sign-in successful"));
  assert.ok(signInSuccess.includes("useUser"));
  assert.ok(signInSuccess.includes("/api/account/identity"));
  assert.ok(signInSuccess.includes("Sign-in successful"));
  assert.ok(signInSuccess.includes("min-h-[100dvh]"));
  assert.ok(signInSuccess.includes("Continue to terminal"));
});
