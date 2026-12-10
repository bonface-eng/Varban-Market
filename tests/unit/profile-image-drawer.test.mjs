import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const upload = readFileSync("src/app/api/storage/upload/route.ts", "utf8");
const r2 = readFileSync("src/app/lib/r2-service.ts", "utf8");
const manager = readFileSync("src/components/account/ProfileImageManager.tsx", "utf8");
const profileTab = readFileSync("src/components/account/ProfileTab.tsx", "utf8");
const drawer = readFileSync("src/components/layout/ProfileDropdown.tsx", "utf8");
const header = readFileSync("src/components/layout/AuthedLayout.tsx", "utf8");
const standardTerminal = readFileSync("src/app/client/terminal/page.tsx", "utf8");
const derivedTerminal = readFileSync("src/app/client/derived-terminal/page.tsx", "utf8");
const mobileTerminal = readFileSync("src/components/terminal/MobileTerminal.tsx", "utf8");
const mobileDerivedTerminal = readFileSync("src/components/terminal/MobileDerivedTerminal.tsx", "utf8");
const adaptiveLayout = readFileSync("src/components/layout/AdaptiveLayout.tsx", "utf8");
const adminSidebar = readFileSync("src/components/layout/AdminSidebar.tsx", "utf8");

test("profile photos and KYC documents share the same private R2 bucket", () => {
  assert.match(upload, /Bucket: R2_BUCKET_NAME/);
  assert.doesNotMatch(upload, /R2_PROFILE_BUCKET_NAME|R2_PROFILE_CONFIGURED|R2_PROFILE_PUBLIC_URL/);
  assert.match(upload, /CacheControl: "private, no-store"/);
  assert.doesNotMatch(r2, /R2_PROFILE_BUCKET_NAME|R2_PROFILE_PUBLIC_URL|R2_PROFILE_CONFIGURED/);
  assert.match(upload, /purpose !== "kyc" && purpose !== "profile"/);
});

test("profile upload is authenticated, image-only, size-limited and signature-checked", () => {
  assert.match(upload, /await verifyUser\(req\)/);
  assert.match(upload, /5 \* 1024 \* 1024/);
  assert.match(upload, /image\/jpeg/);
  assert.match(upload, /image\/png/);
  assert.match(upload, /image\/webp/);
  assert.match(upload, /const jpeg =/);
  assert.match(upload, /const png =/);
  assert.match(upload, /const webp =/);
});

test("profile manager persists uploaded R2 photo URL and storage key to the signed-in user's profile", () => {
  assert.match(manager, /fetch\("\/api\/storage\/upload"/);
  assert.match(manager, /form.append\("purpose", "profile"\)/);
  assert.match(manager, /photoUrl: result.photoUrl, photoKey: result.key/);
  assert.match(manager, /setDoc\(doc\(db, "users", user.uid\)/);
  assert.match(profileTab, /ProfileImageManager/);
});

test("account avatar uses uploaded photo, Google photo, then name initials", () => {
  assert.match(manager, /uploadedUrl \|\| googleUrl/);
  assert.match(drawer, /privateProfilePhoto/);
  assert.match(drawer, /profile\?\.profile\?\.photoUrl/);
  assert.match(header, /ProfileAvatar/);
  assert.match(header, /rounded-full/);
  assert.match(header, /rounded-full/);
});

test("mobile account menu is a full-height responsive drawer with internal scrolling", () => {
  assert.match(drawer, /h-\[calc\(100dvh-env\(safe-area-inset-top\)-env\(safe-area-inset-bottom\)\)\]/);
  assert.match(drawer, /w-\[min\(88vw,390px\)\]/);
  assert.match(drawer, /overflow-y-auto overscroll-contain/);
  assert.ok(drawer.includes('Image src="/assets/sgm-icon.svg"'));
  assert.match(drawer, /alt="Skydale Global Markets"/);
  assert.ok(drawer.includes("border-b border-[#E7E3E0] bg-white"));
  assert.equal(drawer.includes("trader@varbanmarkets.com"), false);
  assert.equal(drawer.includes('"Trader"'), false);
});


test("shared account drawer exposes language selector and role-gated admin navigation", () => {
  assert.match(drawer, /LANGUAGE_LABELS/);
  assert.match(drawer, /setLocale/);
  assert.match(drawer, /isAdmin &&/);
  assert.ok(drawer.includes("href=\"/admin\""));
  assert.match(adminSidebar, /Admin navigation/);
});

test("authenticated client shells and terminal variants use the same ProfileDropdown", () => {
  assert.match(header, /<ProfileDropdown/);
  assert.match(standardTerminal, /<ProfileDropdown/);
  assert.match(derivedTerminal, /<ProfileDropdown/);
  assert.match(mobileTerminal, /<ProfileDropdown/);
  assert.match(mobileDerivedTerminal, /<ProfileDropdown/);
  assert.match(adaptiveLayout, /<AuthedLayout/);
  assert.match(mobileTerminal, /isOpen={isProfileOpen}/);
  assert.match(mobileDerivedTerminal, /isOpen={isProfileOpen}/);
  assert.doesNotMatch(mobileTerminal, /\binline\s*=/);
  assert.doesNotMatch(mobileDerivedTerminal, /\binline\s*=/);
});


test("mobile profile drawer respects device safe areas and keeps language selection touch-friendly", () => {
  assert.match(drawer, /pt-\[env\(safe-area-inset-top\)\]/);
  assert.match(drawer, /pb-\[env\(safe-area-inset-bottom\)\]/);
  assert.match(drawer, /h-\[calc\(100dvh-env\(safe-area-inset-top\)-env\(safe-area-inset-bottom\)\)\]/);
  assert.match(drawer, /min-h-11 w-full[\s\S]*text-base/);
  assert.match(drawer, /onChange=\{\(event\) => setLocale\(event\.target\.value as LocaleCode\)\}/);
});
