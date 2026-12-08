# Public landing-page hero and banner image audit

Audit date: 22 November 2026  
Scope: public pages linked from the landing-page navigation and adjacent account/platform/information routes. This is a source-code audit; external image URLs were not independently tested for HTTP availability, licensing, or hotlink permission.

## Findings

| Page | Current state | Assessment | Recommended action |
|---|---|---|---|
| Home `/` | Two rotating hero images from `placeholder-images.json`; footer banner and mobile showcase also configured | Hero is present, but its imagery is generic third-party trading editorial photography. Mobile showcase is a local app image and should be checked against the current product UI. | Keep the hero layout; replace with approved institutional trading-floor / multi-screen execution photography. Replace mobile showcase with a current Varban terminal screenshot. |
| Markets `/markets` | Full-width hero uses a Picsum random-image URL | <strong>Placeholder image</strong>; unsuitable for production brand presentation and not guaranteed to remain consistent. | Replace with a curated global multi-asset market-data wall / trading floor image. |
| Forex `/markets/forex` | Hero uses the StoneX multi-asset liquidity image also used on other pages | Image exists, but it is a small landscape asset stretched to a wide hero and is not clearly Forex-specific. | Use a wide currency trading workstation / FX dealing desk image; reserve currency-pair artwork for supporting sections. |
| Commodities `/markets/commodities` | Hero uses a GoldBroker image whose URL appears to be a logo/thumbnail-style asset; separate gold-bars image is repeated in the hero composition | Hero is present but the source and crop are weak for a full-width banner. | Replace with a wide, high-resolution gold, crude-oil and industrial commodities photograph. Use a separate supporting image for the floating asset visual. |
| Demo account `/accounts/demo` | Hero uses an external news-site trading-floor image | Hero exists; source is editorial and not product-specific. | Use a clean practice-terminal / trading workstation image, distinct from the home hero. |
| Standard account `/accounts/standard` | Hero uses the StoneX multi-asset liquidity image | Hero exists, but source is low-resolution for a 450–550px banner and unrelated third-party branding may be present. | Use a wide institutional multi-asset workstation photograph. |
| Professional account `/accounts/professional` | Hero uses the same generic trading-desk image as the home page | Hero exists, but repeated imagery weakens page distinction. | Use a professional dealing-room / multi-monitor execution image. |
| Desktop platform `/platforms/desktop` | Intro/hero section is text-led; terminal image appears lower in the page | **No dedicated hero/banner image** in the opening section. | Add a wide desktop terminal screenshot or product-led workstation banner at the top. Prioritise a genuine Varban interface capture over stock photography. |
| Mobile platform `/platforms/mobile` | Full-width hero and supporting mobile showcase image are configured | Hero is present; hero image is a generic stock trading photo. | Use an authentic mobile terminal screenshot/device composition; keep app-store badges separate. |
| VPS `/platforms/vps` | Hero has an external data-centre image | Hero exists, but external source reliability and usage rights are unverified. | Use approved server-rack / low-latency infrastructure photography with a wide crop. |
| Protection `/protection` | Hero and a body image reuse the same external online-payment-security image | Hero exists, but duplicated image treatment and generic payment imagery reduce relevance to account and custody security. | Use a distinct cybersecurity / secure account-access hero; supporting body image should show layered account protection, not a repeated payment graphic. |
| Payments `/how-it-works/payments` | Hero and body use the same external payment-security image | Hero exists, but duplicated asset and unrelated stock source. | Use a dedicated card/bank-transfer/verified-wallet payments banner and separate process illustration below. |
| Technology `/technology` | Opening hero uses configured `mt5_hero` image | Hero exists; currently shares the generic trading-floor photo used elsewhere. | Use a dedicated platform architecture / execution infrastructure visual, with product UI as the secondary image. |

## Priority order

1. **Add a dedicated opening banner to Desktop Platform.** It is the clearest missing hero in this sample.
2. **Replace the Markets hub Picsum image.** It is an explicit placeholder and may vary unpredictably.
3. **Replace weak/reused Forex, Commodities, Standard and Professional hero imagery** with page-specific, wide assets.
4. **Separate Protection and Payments imagery.** Avoid reusing the same payment-security image for both page hero and body content.
5. **Use genuine Varban product captures** for desktop/mobile terminal showcases instead of implying that generic third-party trading screenshots are the Varban interface.

## Asset and implementation notes

- The shared image registry is `src/app/lib/placeholder-images.json`.
- Existing local assets include `/assets/mobile.jpg`, `/assets/footer.jpg`, and `/assets/auth.png`.
- Do not use a random-image endpoint for a branded hero.
- Before production use, confirm each external asset's direct URL, responsive crop, hotlink policy and licence. Prefer owned/commissioned assets or properly licensed sources.
- Keep meaningful alt text and responsive image sizing. Do not add hero images to text-heavy legal or support pages solely for decoration.
