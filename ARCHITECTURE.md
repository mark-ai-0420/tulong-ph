# TulongPH Architecture

## System purpose

TulongPH is an offline-first civic application built on Next.js 16 App Router, React 19, and Tailwind CSS v4. It runs entirely on client devices across three core civic pillars—Medical (`/`), Education (`/edukasyon`), and Worker (`/manggagawa`)—plus dedicated Privacy (`/privacy`) and Offline Install (`/install`) routes. It evaluates public assistance eligibility, calculates medical/education/worker statutory benefits, and produces printable low-ink application packets without transmitting citizen data over the network.

## Routes and application shell

| Route | Purpose | Offline caching |
| --- | --- | --- |
| `/` | Medical Triage (`TriageWizard`), Printable Forms & PDF Packet, and Hospital & Malasakit Directory (`DirectoryView`) as client tabs | Precached by `public/sw.js` |
| `/edukasyon` | Education Aid Wizard, School/LGU Scholarship Directory (`EducationDirectoryView`), and Education PDF Packet | Precached by `public/sw.js` |
| `/manggagawa` | Worker Aid & Benefits Wizard, SEnA/Pension/MP2 Calculators, Regional Worker Desk Directory (`WorkerDirectoryView`), and Worker PDF Packet | Precached by `public/sw.js` |
| `/privacy` | Privacy & Pisonet Guide, local storage inspection, `.tulongph` encrypted backup/restore, and manual wipe controls | Precached by `public/sw.js` |
| `/install` | PWA installation instructions for Android, iOS, and desktop browsers, offline readiness check, and offline A4 QR poster preview & PDF download | Precached by `public/sw.js` |

`public/sw.js` precaches all 5 static shell routes (`/`, `/edukasyon`, `/manggagawa`, `/privacy`, `/install`) and their hashed `/_next/static/` assets using network-first navigation with cache fallback and cache-first immutable asset serving. It never caches or intercepts personal applicant data and deletes all `CacheStorage` entries when `CLEAR_CACHE` is posted during a Pisonet wipe.

## Components and responsibilities

| Component | Responsibility | Owns data or state |
| --- | --- | --- |
| `TriageWizard` (`src/components/TriageWizard.tsx`) | Guides multi-step medical intake, diagnosis capture, hospital matching, GL/quota tracking, and aid stacking | Active intake form state |
| `BillingCalculator` & `TriageEngine` (`src/lib/triageEngine.ts`, `src/lib/billingCalculator.ts`) | Computes VAT and Senior/PWD relief, then a confirmed PhilHealth case rate. Z Benefits, CAF, PCSO MAP, Malasakit MAIP, and DSWD stay advisory | Ephemeral calculation state |
| `DocumentVault` (`src/components/DocumentVault.tsx`, `src/lib/documentVault.ts`, `src/lib/compressor.ts`) | Unified 16-slot client-side `<2MB` document vault using zero-dependency HTML5 `<canvas>` + `jsPDF` compression and IndexedDB persistence (`src/lib/storage.ts`) | `IndexedDB` (`idb-keyval`) |
| `PDFPacketGenerator` (`src/lib/pdfGenerator.ts`, `src/lib/pdf/pdfPrimitives.ts`, `src/lib/pdf/educationPdfBuilder.ts`, `src/lib/pdf/workerPdfBuilder.ts`, `src/lib/pdf/qrPosterPdfBuilder.ts`, `src/lib/qrCode.ts`) | Generates printable low-ink black-and-white official intake packets, worksheets (including DOLE LA 06-20 HR follow-up letters, Medical Burial Aid Request & Checklists, and RA 11261 First-Time Jobseeker worksheets with strict zero-vault-attachment enforcement and synchronous wipe-checked `savePdfDocument()`), and offline ISO/IEC 18004 Version 3-M A4 QR posters via `jsPDF` | In-memory canvas / blob |
| `Medical & Education Emergency Guides` (`src/lib/medicalEmergencyGuides.ts`, `src/components/triage/MedicalEmergencyGuidesCard.tsx`, `src/lib/educationJobseekerGuide.ts`, `src/components/education/FirstTimeJobseekerCard.tsx`, `src/components/shared/useWorksheetPrivacy.ts`) | Pure 4-language builders, contextual Step 3 cards (PhilHealth POS, Burial Stacking, RA 11261 First-Time Jobseeker), and shared reactive wipe-suppression hook (`tulongph-wipe-state-changed`, `tulongph-data-cleared`, wipe-conditioned `beforeprint`) protecting personalized previews and clipboard fallbacks | Ephemeral UI state |
| `WorkerJobLossGuide` (`src/lib/workerJobLossGuide.ts`, `src/components/worker/WorkerJobLossPlaybookCard.tsx`) | Pure 4-language builders and contextual Step 3 card for the 72-hour job-loss playbook, unremitted contributions guide, and copyable/printable DOLE LA 06-20 HR follow-up letter (with keyboard-focused `<textarea>` fallback and Print Forms `'demand_letter'` handoff) | Ephemeral UI state |
| `RouteMemory & SharedContext` (`src/lib/routeMemory.ts`, `src/lib/storage.ts`) | Serializes single-tab `SharedFamilyContext` auto-sync writes with wipe/restore guards, enforces in-tab failed-wipe freeze (`isWipeFailedFrozen`), and persists per-route tab/step memory in `sessionStorage` with monotonic restore-marker invalidation | `localStorage` & `sessionStorage` |
| `ShareChecklist` (`src/lib/shareChecklist.ts`, `src/components/shared/ShareChecklistCard.tsx`) | Builds strict allowlist-only Messenger/Viber/SMS checklist text (zero direct identifiers, zero applicant free text, diagnosis-invariant for Medical) with accessible clipboard copy and keyboard-focused manual `<textarea>` fallback | Ephemeral UI state |
| `PrintLifecycle` (`src/lib/printLifecycle.ts`) | Tracks and cleans up active print `blob:` URLs and hidden print iframes so no print artifacts linger after printing or privacy wipe | Active print blob/iframe registry |
| `Directories` (`src/components/DirectoryView.tsx`, `src/components/education/EducationDirectoryView.tsx`, `src/components/worker/WorkerDirectoryView.tsx`) | Client-side search and filtering across 200+ Malasakit hospitals, 192 schools/TESDA centers, LGU scholarships, and 18-region worker desks | Static bundled datasets |
| `PisonetPrivacy` (`src/components/shared/PisonetPrivacyDialog.tsx`, `src/components/shared/IdlePrivacyGuard.tsx`) | Manages 1-click total privacy wipe and automatic inactivity protection (13-minute warning banner + 15-minute auto-wipe across tabs) | Local cache purge & idle timers |
| `EncryptedBackup` (`src/lib/encryptedBackup.ts`) | Client-side AES-GCM 256-bit + PBKDF2-SHA256 `.tulongph` export/import with cross-tab lease locking and pre-restore rollback journaling | Local encrypted file I/O |
| `Localization` (`src/lib/i18n.ts`) | 6-language core UI dictionary (`taglish`, `cebuano`, `hil`, `war`, `ilocano`, `en`) with `BaseLanguage`/`Language`/`LocalizedMap<T>` typing (including 6-language `StackingInfographic`; secondary cards/exports retain 4-language dictionaries and fall back to `taglish` for `hil` and `war`), synchronized via `tulong_lang` in `localStorage` and `document.documentElement.lang` across all 5 routes | Shared language preference |

## Data flow

```
[User Input: Medical / Education / Worker Case]
         │
         ▼
[Deterministic Statutory Engines] ──(Deduction / Eligibility Rules)──► [Results & Action Roadmaps]
         │                                                                       │
         ▼                                                                       ▼
[Unified Document Vault & IndexedDB] ──────────────────────────────► [Client-side PDF Generators]
         │                         │                                             │
         ▼                         ▼                                             ▼
[Encrypted .tulongph Backup]  [Pisonet Wipe / 15-min Idle Guard]      [Printable Packet & PrintLifecycle]
```

1. **Intake & Triage**: User enters demographic, hospital/school/employer, and billing or wage data in client-side React state.
2. **Calculation**: Pure deterministic TypeScript engines (`src/lib/triageEngine.ts`, `src/lib/billingCalculator.ts`, `src/lib/educationEngine.ts`, `src/lib/workerBenefitsCalculator.ts`) compute deductions and eligibility in statutory sequence.
3. **Local Persistence**: Drafts, trackers, and `<2MB` compressed documents save locally in browser `IndexedDB` (`src/lib/storage.ts`). Personal devices can optionally export/restore password-encrypted `.tulongph` backups via `src/lib/encryptedBackup.ts`. No network requests carry applicant data.
4. **Document Generation & Print Cleanup**: `src/lib/pdfGenerator.ts` and `src/lib/pdf/{pdfPrimitives,educationPdfBuilder,workerPdfBuilder}.ts` compile vector-sharp monochrome pages in the client thread; `src/lib/printLifecycle.ts` revokes print `blob:` URLs and tears down print iframes.
5. **Session Purge & Idle Guard**: On shared/pisonet terminals, clicking the wipe action in `PisonetPrivacyDialog.tsx`—or leaving the session idle for 15 minutes (after a 13-minute warning in `IdlePrivacyGuard.tsx`)—executes `clearAllUserData()` to purge all `IndexedDB` stores, `localStorage`, `sessionStorage`, `CacheStorage`, and active print `blob:` URLs/iframes.

## External dependencies

| Dependency | Purpose | Failure behavior |
| --- | --- | --- |
| `jspdf` | Client-side PDF generation and `<2MB` PDF bundling (`src/lib/compressor.ts` uses native HTML5 `<canvas>` + `jsPDF`, with zero external image-compression library) | In-browser error banner; fallback to HTML print preview |
| `idb-keyval` | Local storage wrapper for `IndexedDB` | Graceful fallback / user warning if browser storage is restricted |
| `lucide-react` | Civic iconography | Bundled statically at build time |

## Security and trust boundaries

- **Zero-Telemetry Policy**: Intake data, names, diagnosis text, school/employer records, and uploaded scans never leave the client browser.
- **Client Sanitization**: All form inputs are validated and sanitized in client state prior to persistence or PDF embedding.
- **No Remote Credentials**: The application requires no API keys, server sessions, or third-party authentication tokens.
- **Pisonet Hardening**: Dedicated 1-click confirmation dialog (`PisonetPrivacyDialog.tsx`), 13-minute warning / 15-minute automatic idle wipe (`IdlePrivacyGuard.tsx`), `PrintLifecycle` blob/iframe revocation, and explicit Pisonet warnings on `.tulongph` backup controls.

## Operational constraints

- **Static / Edge Delivery**: Deployed as static assets and Edge-rendered Next.js routes at `https://tulongph.vercel.app`.
- **Bundle Budget**: Optimized for low-bandwidth cellular environments (1-bar LTE/3G) common in Philippine public hospitals, with 5 precached offline shell routes in `public/sw.js`.
- **Printer Compatibility**: Generated PDFs and print views target standard monochrome laser and inkjet printers (A4 / Letter dimensions).

## Open questions

- None at present.
