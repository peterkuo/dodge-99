# Dodge 99

**Play online:** https://peterkuo.github.io/dodge-99/

**More tools by TaiOne:** https://peterkuo.github.io/webApps/

A minimalist, offline-ready geometric bullet-dodging survival game inspired by classic 99-second reflex challenges. Engineered for fair cross-device competition across phones, tablets, and desktops.

## Highlights

- **Fair cross-device controls:** On mobile, drag anywhere or on the dedicated bottom thumb pad using relative offset steering (`1.25×` default sensitivity, customizable in `?`) so your finger never covers the craft. On desktop, use Arrow keys / WASD or hold left-click to drag. All inputs share the exact same top speed cap with sub-stepped swept collision detection.
- **Crisp hitbox & graze feedback:** Only the bright center dot inside your diamond craft is vulnerable. Skimming close to bullets rewards subtle audio-visual graze ticks without screen shake.
- **Escalating geometric phases & 99.00s graduation:** Progress through straight barrages, dashed-line snipers, splitting diamonds, and gapped walls on a fixed `4:5` arena. Survive 99.00s to enter Overclock mode.
- **Last-2s death replay:** On impact, the radar freezes and draws your final 2-second path plus the lethal bullet trajectory so every run feels fair and clear.
- **Daily Seed challenges:** Deterministic PRNG (`#seed=YYYYMMDD`) gives everyone the exact same barrage each day, with one-tap result and challenge sharing.
- **Private & offline-first:** Zero accounts, zero uploads, zero external runtime CDNs. Press `Ctrl+S` / `⌘S` anytime to save a standalone offline HTML file.

## Platforms & Installation

- **iPhone / iPad (Safari):** Tap Share → Add to Home Screen → Add. Installed mode uses manual updates via `?` → *Check for updates and install*.
- **Android (Chrome):** Open the `⋮` menu → Install / Add to Home screen.
- **Desktop & Browser tab:** Checks for updates automatically when online; works offline once cached.

## Languages

Full interface support for 18 languages (`en`, `zh-TW`, `zh-CN`, `ja`, `ko`, `es`, `pt`, `fr`, `de`, `it`, `ru`, `tr`, `ar`, `hi`, `bn`, `id`, `vi`, `th`) with automatic primary-language detection and RTL support for Arabic.

## Privacy & Analytics

Game preferences and personal bests stay strictly in your browser's `localStorage`. On the public GitHub Pages site only, a cookieless GoatCounter page view is recorded without query parameters, hash seeds, or user data.

## Development

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author & License

I write under the pen name **TaiOne**, which sounds like Taiwan.

Released under the [MIT License](./LICENSE).
