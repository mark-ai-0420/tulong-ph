# TulongPH Product Requirements Document (PRD)

## Summary

TulongPH ([https://tulongph.vercel.app](https://tulongph.vercel.app)) is an open-source, offline-ready civic web application that empowers distressed Filipino families, students, and workers to navigate Philippine government medical, education, and labor assistance programs (PhilHealth, Malasakit Centers / MAIP, PCSO MAP, DSWD AICS, DOH CAF, CHED/UniFAST, DOST-SEI, TESDA, SSS, GSIS, Pag-IBIG, ECC, DOLE, and OWWA/DMW). It provides deterministic aid-stacking calculations, nationwide 18-region directories (including NIR), low-ink printable official intake packets, a unified 16-slot `<2MB` document vault, 6-language regional localization (4-language full coverage + Hiligaynon/Ilonggo and Waray core coverage), and privacy-first local storage with optional encrypted `.tulongph` backup.

## Users and context

- **Primary users**:
  - Families and caregivers managing acute hospitalizations, dialysis/chemotherapy, or medical crises under heavy stress.
  - Students and parents navigating public/private tuition vouchers, scholarships, and LGU stipends.
  - Private, government, informal, and OFW workers claiming statutory benefits, unpaid wages, pensions, or repatriation aid.
  - Medical Social Workers (MSWD) assessing indigent patients in public hospitals.
  - Citizens using public internet cafes (pisonet/computer shops) without private devices.
- **Current workflow**:
  - Citizens endure manual queueing across multiple disconnected government desks without knowing which program applies first or what documents are required.
  - Frequent rejection or delays caused by missing documents, oversized portal scans (`>2MB`), or applying to programs out of sequence.
- **Constraints**:
  - Low or intermittent cellular connectivity in hospital wards and remote provinces.
  - Strict data privacy: no citizen medical, educational, or employment identifying information may be uploaded to central servers or third-party tracking services.
  - Printable documents must use minimal ink for economical printing at budget computer shops.

## Goals

- Provide accurate deduction order and stacking estimates for medical hospital bills:
  The estimate applies VAT removal and Senior/PWD relief before a confirmed PhilHealth case rate. Z Benefits stay advisory and are not a deduction step.
- Provide deterministic scholarship eligibility matching (`/edukasyon`) and worker benefit, SEnA wage, pension, and MP2 calculators (`/manggagawa`).
- Generate pixel-accurate, pre-filled printable intake sheets and worksheets across all three pillars using a reusable 16-slot `<2MB` client-side document vault.
- Maintain 100% client-side privacy with 1-click Pisonet wipe, automatic idle privacy wipe, a dedicated `/privacy` center with `.tulongph` encrypted backup/restore for personal devices, and a dedicated `/install` PWA guide.
- Support conversational localization across 6 Philippine languages (`taglish`, `cebuano`, `hil`, `war`, `ilocano`, `en`) on core routes/wizards and the 5-step stacking guide (with Taglish fallback on secondary tracker/export dictionaries for `hil` and `war`) and offline usage across all 5 static app shell routes.

## Non-goals

- TulongPH does **not** process, disburse, or guarantee government funds or eligibility approvals (assistance is provided solely by authorized government agencies).
- No server-side applicant database, login accounts, or cloud document vault.
- No commercial monetization, paywalls, or third-party advertising.

## Requirements and acceptance criteria

| ID | Requirement | Acceptance criteria | Priority |
| --- | --- | --- | --- |
| R1 | Medical Triage, Aid Stacking, Emergency Guides & Trackers (`/`) | Computes the estimate as VAT, then Senior/PWD relief, then a confirmed PhilHealth case rate. Z packages, Konsulta/YAKAP, Malasakit, PCSO/PACe/Senate, CAF, and DSWD stay advisory desk guidance, with clean zero/partial-bill handling; includes contextual Step 3 PhilHealth Point-of-Service (POS) / RA 11223 / Circular 2022-0013 emergency guidance, Burial & Funeral Aid Stacking (supporting funeral-only cases with blank hospital fields alongside burial-with-hospital-bill cases, identifier-free funeral share text, and a printable/copyable Burial Assistance Request & Checklist in Print Forms excluding vault attachments), local GL cooldown tracker, identified hemodialysis package year of 156 sessions and a separate chemotherapy quota, and RA 6675 generic prescription guide. | Must |
| R2 | Printable Intake Packets & 16-Slot Document Vault | Generates low-ink black-and-white PDF packets client-side using `jsPDF`; unified 16-slot `<2MB` vault compresses images via HTML5 `<canvas>` + `jsPDF` for reuse across Medical, Education, and Worker packets. | Must |
| R3 | 18-Region Nationwide Directories | Searchable directories covering all 18 administrative regions (including NIR and BARMM): 200+ Malasakit hospitals, 192 schools/TESDA centers, LGU scholarships, and regional DOLE/NLRC/OWWA/ECC/SSS/Pag-IBIG/GSIS worker desks. | Must |
| R4 | Privacy Center, Pisonet Wipe, Idle Guard & `.tulongph` Backup (`/privacy`) | 1-click wipe (`clearAllUserData()`) and 13-min warning / 15-min idle auto-wipe purge all `IndexedDB` stores, `localStorage`, `sessionStorage`, `CacheStorage`, and active print `blob:` URLs/iframes, with an in-tab failed-wipe freeze guard blocking Step 1 writers until reload. Personal devices can export/restore AES-GCM 256-bit `.tulongph` backups with explicit Pisonet warnings. | Must |
| R5 | Education & Worker Pillars, Cross-Pillar Continuity & Trackers (`/edukasyon`, `/manggagawa`) | 13-program Education wizard with priority degree matcher, application calendar, GWA/stipend retention tracker, and a contextual Step 3 First-Time Jobseeker Act (RA 11261 / IRR JMC No. 001, s. 2019) guide + copyable/printable A4 Barangay Certification (Annex A) & DOLE Form 2 Oath of Undertaking (Annex B) preparation worksheet (excluding vault attachments, bridging into `/manggagawa`); 15-program Worker wizard with DOLE SEnA wage itemizer, SSS/GSIS pension & MP2 calculators, OFW repatriation case tracker, and a contextual Step 3 Worker Job-Loss Survival Pack (72-hour job-loss timeline, unremitted SSS/PhilHealth/Pag-IBIG complaint guide, and copyable + printable A4 DOLE Labor Advisory 06-20 HR Final Pay & COE follow-up letter in all 4 languages). User edits auto-sync shared household context (`SharedFamilyContext`) across pillars, per-route tab/step memory persists in `sessionStorage` with wipe/restore invalidation, numeric fields use mobile-friendly placeholder ergonomics (`0` renders empty with `placeholder="0"`), and Step 3 across all three pillars includes a 1-tap Messenger/Viber/SMS checklist share card guaranteed free of direct identifiers and applicant free text. | Must |
| R6 | 6-Language Core Localization, Offline PWA & Printable QR Poster (`/install`) | Full conversational i18n in `taglish`, `cebuano`, `hil` (Hiligaynon/Ilonggo), `war` (Waray/Waray-Waray), `ilocano`, and `en` across core app shells (`/`, `/edukasyon`, `/manggagawa`, `/install`), shared chrome, 1-2-3 Quick Guide, Glossary, 5-step Stacking Guide (`StackingInfographic`), Pisonet Wipe, pillar wizards, and the LGU letter pipeline (with Taglish fallback for `hil` and `war` on secondary tracker/export dictionaries), synced via `tulong_lang` and `html[lang]` across all 5 routes; Service Worker (`public/sw.js`) precaches all 5 static shell routes (`/`, `/edukasyon`, `/manggagawa`, `/privacy`, `/install`) with a dedicated `/install` guide featuring an inline offline ISO/IEC 18004 QR code preview (`https://tulongph.vercel.app`) and 1-tap monochrome A4 QR poster PDF download. | Must |

## Risks and trust boundaries

- **Zero Data Leakage**: All medical diagnoses, PhilHealth PINs, school/employer details, and uploaded documents reside solely in browser storage (`IndexedDB`). No analytics or telemetry on applicant identity.
- **Legal & Agency Clarity**: Clear disclaimers stating that TulongPH is an independent civic utility and that public assistance is free from government agencies. Never facilitate fixer transactions.

## Open questions

| Question | Owner | Needed by |
| --- | --- | --- |
| Annual PhilHealth benefit ceiling and NWPC wage order updates | Product Owner | Q1 2027 |
| Ongoing updates to LGU-specific scholarship and financial assistance guidelines | Community Maintainers | Ongoing |
