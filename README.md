# TulongPH 🇵🇭
### Kalusugan, Edukasyon at Manggagawa — Philippine Civic Assistance Navigator

[![Live App](https://img.shields.io/badge/Live%20App-tulongph.vercel.app-1E2D40?style=for-the-badge&logo=vercel)](https://tulongph.vercel.app)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](LICENSE)
[![Next.js 16](https://img.shields.io/badge/Next.js-16%20Turbopack-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![Lighthouse Score](https://img.shields.io/badge/Lighthouse-100%2F100-success?style=for-the-badge&logo=lighthouse)](https://tulongph.vercel.app)

> **"Huwag mawalan ng pag-asa. May tulong ang gobyerno."**  
> *Never face a crisis alone. Free government assistance is available.*

**TulongPH** is a 100% free, offline-ready civic web application guiding Filipino families, students, and workers through Philippine government healthcare, education, and labor assistance across all **18 administrative regions** (including the Negros Island Region / NIR), localized across **6 Philippine languages** (**Taglish**, **Cebuano / Bisaya**, **Hiligaynon / Ilonggo**, **Waray**, **Ilocano**, and **English** — full 6-language coverage on core routes, wizards, and the 5-step stacking guide, with Taglish fallback on secondary trackers and exports for Hiligaynon and Waray).

---

## 📸 Screenshots

| Desktop Experience | Mobile PWA View |
| :---: | :---: |
| ![TulongPH Desktop](screenshots/tulongph-desktop-home.png) | ![TulongPH Mobile](screenshots/tulongph-mobile-home.png) |

---

## 🌟 Core Pillars & Routes

### 1. 🏥 Kalusugan at Ospital (`/`)
- **5-Layer Medical Aid Stacking**: Automatically calculates statutory deduction order across PhilHealth Case Rates & Z-Benefits, Senior/PWD discounts, Malasakit Centers (RA 11463 / DOH MAIP), PCSO MAP / OP-PACe / Senate / Congressional & LGU GLs, DOH Cancer Assistance Fund (CAF), and DSWD AICS:
  $$\text{Total Bill} \rightarrow \text{PhilHealth} \rightarrow \text{Senior/PWD} \rightarrow \text{Malasakit (MAIP)} \rightarrow \text{PCSO / PACe / Senate} \rightarrow \text{DSWD AICS}$$
- **200+ Malasakit Hospital Directory**: Live autocomplete and regional directory across all **18 administrative regions** (NCR, CAR, Regions I–XIII, BARMM, and NIR) with on-site desk hours, classifications (DOH-retained vs. LGU vs. private), and dialable hotlines.
- **Emergency Guides, Trackers & Prescription Guide**: Contextual PhilHealth Point-of-Service (POS) emergency guidance and Burial & Funeral aid stacking (with printable request & checklist), local Guarantee Letter (GL) cooldown tracker, 156-session dialysis & chemotherapy quota tracker, and DOH/RA 6675 generic prescription preparation guide.

### 2. 🎓 Edukasyon at Scholarship (`/edukasyon`)
- **13-Program Scholarship Engine**: Evaluates JHS/SHS vouchers (PEAC), Free Higher Education (FHE), CHED/UniFAST (TES, TDP, CMSP, CoScho, MSRS), DOST-SEI, TESDA, OWWA, and DSWD educational assistance.
- **School, Degree, LGU & First-Time Jobseeker Tools**: Autocomplete across 192 SUCs, LUCs, private HEIs, and TESDA centers, 190-program priority degree matcher with annual application calendar, 18-region LGU/Provincial scholarship directory, semester GWA retention & stipend tracker, and an RA 11261 First-Time Jobseeker guide with printable Barangay Certification & DOLE Oath worksheets.

### 3. 👷 Manggagawa at Benepisyo (`/manggagawa`)
- **15-Program Worker Calculator**: Models SSS, GSIS, Pag-IBIG, Employees' Compensation (ECC), DOLE (SEnA, TUPAD, DILP, SPES), and OWWA/DMW benefits and loans using official NWPC regional wage references.
- **SEnA Wage, Pension, Job-Loss & OFW Tools**: Interactive DOLE SEnA unpaid wage / 13th-month / SIL / separation pay itemizer, 72-hour Worker Job-Loss Survival Pack (unremitted contributions guide + printable DOLE Labor Advisory 06-20 HR Final Pay & COE letter), SSS/GSIS disability & retirement pension estimator, Pag-IBIG MP2 simulator, OFW contract & DMW/OWWA repatriation case tracker, and an 18-region worker desk directory.

### 4. 🖨️ Unified `<2MB` Document Vault, Low-Ink PDF Packets & Safe 1-Tap Share
- **16-Slot Unified Client-Side Vault**: Upload once and reuse across Medical, Education, and Worker packets. Zero-dependency HTML5 `<canvas>` + `jsPDF` compression keeps files strictly under the `2MB` government portal limit.
- **Pisonet-Friendly Printable Packets & Identifier-Free Checklist Share**: Monochrome, low-ink A4 forms and worksheets generated 100% client-side with `jsPDF`, plus 1-tap Native Web Share (`navigator.share`), clipboard fallbacks, and an identifier-free Messenger/Viber/SMS checklist share card.

### 5. 🛡️ Privacy, Encrypted Backup (`/privacy`) & Offline PWA Install (`/install`)
- **100% Client-Side Privacy**: All records and scans stay in local browser storage (`IndexedDB` / `localStorage`). Zero server uploads or analytics on applicant PII.
- **Optional Zero-PII Q&A Assistant**: Opt-in multilingual Civic Aid Q&A powered by the Gemini Interactions API (`gemini-3.5-flash-lite`, `store: false`, streaming via `/api/assistant`) with pre-send PII checks and full offline fallback.
- **Pisonet Mode & Idle Privacy Guard**: 1-click total privacy wipe (`clearAllUserData()`) plus automatic inactivity protection (13-minute warning + 15-minute auto-wipe) purging all `IndexedDB` stores, `localStorage`, `sessionStorage`, `CacheStorage`, and active print `blob:` URLs/iframes.
- **Encrypted `.tulongph` Backup (`/privacy`)**: Optional AES-GCM 256-bit + PBKDF2-SHA256 local export/restore for personal smartphones and home computers, with prominent warnings against use on shared Pisonet terminals.
- **Installable Offline PWA & Printable QR Poster (`/install`)**: Dedicated installation guide for Android, iOS, and desktop backed by `public/sw.js` precaching all 5 static shell routes (`/`, `/edukasyon`, `/manggagawa`, `/privacy`, `/install`), plus an offline QR code preview (`https://tulongph.vercel.app`) and printable A4 QR poster PDF.

---

## 🛠️ Tech Stack & Architecture

- **Framework**: [Next.js 16](https://nextjs.org) (App Router, Turbopack) & React 19
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com) with Civic Editorial typography & color tokens
- **PDF & Compression**: [jsPDF](https://github.com/parallax/jsPDF) + zero-dependency HTML5 `<canvas>` client-side compression (`src/lib/compressor.ts`)
- **Local Persistence & Crypto**: `idb-keyval` (`IndexedDB`) + Web Crypto API (`AES-GCM` / `PBKDF2`)
- **Icons**: [Lucide React](https://lucide.dev)
- **Deployment**: [Vercel Edge Network](https://tulongph.vercel.app)

---

## 🚀 Getting Started

### Prerequisites
- Node.js 20+
- [pnpm](https://pnpm.io/) (`npm i -g pnpm`)

### Installation & Local Run

```bash
# Clone the repository
git clone https://github.com/mark-ai-0420/tulong-ph.git
cd tulong-ph

# Install dependencies
pnpm install

# Start development server
pnpm run dev
```

To enable the optional **Civic Aid Q&A Assistant**, set `GEMINI_API_KEY` in `.env.local` (or your deployment environment variables). You can optionally override the model with `GEMINI_MODEL` (defaults to `gemini-3.5-flash-lite`; restricted to an allowlist of low-cost models). Without it, TulongPH remains 100% functional offline with all calculators, directories, and PDF packets.

#### AI Security, Rate Limits & Budget Controls
The `/api/assistant` route enforces layered protections out of the box (no extra database required):
- **Rate Limits & Concurrency:** Per-IP sliding window (`ASSISTANT_RPM_LIMIT`, default `6`/min; `ASSISTANT_RPH_LIMIT`, default `30`/hr) and max `1` active stream per IP, using process-salted SHA-256 IP hashes (never raw IPs).
- **Daily Budget Cap & Output Cap:** Global UTC-day limits (`ASSISTANT_DAILY_REQUEST_LIMIT`, default `500`/day; `ASSISTANT_DAILY_TOKEN_BUDGET`, default `500000` estimated tokens/day per server instance), plus `max_output_tokens: 1100`, `16KB` request body cap, and `800`-char question / `4`-turn history caps.
- **Emergency Kill Switch:** Set `ASSISTANT_ENABLED=false` to immediately pause online Q&A without affecting offline tools.
- **Prompt-Injection & Origin Defense:** Same-origin check (`403`), invisible-character stripping, `<user_question>` / `<conversation_history>` delimiter wrapping, deterministic pre-flight injection blocking (`400`, zero tokens spent), and strict civic domain scope in the system prompt.
- **Recommended for High-Traffic Production:** Pair these per-instance guards with Vercel Firewall rate limits and a hard spend alert/cap in Google AI Studio.
- **Optional shared limits:** See [Shared limits setup](docs/SHARED-LIMITS-SETUP.md) for cross-instance rate limits, concurrency and daily budgets with Upstash Redis.

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Verification, Testing & Build

```bash
# Lint
pnpm run lint

# Type check (generate Next.js 16 route types first on fresh checkouts)
pnpm exec next typegen && pnpm exec tsc --noEmit

# Unit test suite
pnpm run test:unit

# Brand assets & metadata check (offline, no writes)
node scripts/generate-brand-assets.mjs --check

# End-to-end autocompute browser test (requires local server/browser access)
pnpm run test:e2e

# Production build
pnpm run build
```

---

## 📄 Civic Notice & Legal Disclaimer

*TulongPH is an independent, open-source civic utility hosted at [https://tulongph.vercel.app](https://tulongph.vercel.app). It is not an official Philippine government agency portal. Government medical, educational, and labor assistance from DOH, PCSO, DSWD, CHED, DOLE, SSS, GSIS, Pag-IBIG, and Malasakit Centers is 100% FREE. Never pay fixers or third parties for public aid.*

---

## 📜 License

Distributed under the [MIT License](LICENSE).

## 📚 Project Context & Documentation

- **Product Requirements**: [PRD.md](PRD.md)
- **Architecture & System Design**: [ARCHITECTURE.md](ARCHITECTURE.md)
- **Civic Design System**: [DESIGN.md](DESIGN.md) & [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)
- **User Experience Flows**: [docs/UX_FLOWS.md](docs/UX_FLOWS.md)
- **Roadmap**: [roadmap.md](roadmap.md)
- **Architecture Decision Records**: [docs/adr/0001-template.md](docs/adr/0001-template.md)
- **Agent Instructions & Guardrails**: [AGENTS.md](AGENTS.md)
