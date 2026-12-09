# TulongPH UX Flows

## Flow inventory

| Flow | User goal | Entry point | Success state |
| --- | --- | --- | --- |
| Medical Triage & Aid Stacking | Calculate remaining hospital bill after PhilHealth, Senior/PWD, Malasakit, PCSO/PACe/Senate, and DSWD | `/` (`Triage` tab) | Actionable aid roadmap with deduction breakdown, trackers, and on-site desk instructions |
| Printable Forms & PDF Packet | Download, share, or print pre-filled official intake sheets and bundled `<2MB` documents | `/` (`Print Forms` tab), `/edukasyon` (`Print Forms` tab), `/manggagawa` (`Print Forms` tab) | Low-ink monochrome PDF packet ready for hospital, school, or labor desks |
| Nationwide Directories | Locate nearest Malasakit hospital, school/LGU scholarship, or 18-region worker desk | `/` (`Directory` tab), `/edukasyon` (`Directory` tab), `/manggagawa` (`Directory` tab) | Matched facility or regional desk with address, dialable hotlines, and office hours |
| Education Aid Wizard | Match scholarships (FHE, CHED/UniFAST, DOST-SEI, TESDA, OWWA, LGU) and track GWA/stipends | `/edukasyon` (`Guide & Calculator` tab) | Tailored scholarship stack, priority degree match, application calendar, and printable packet |
| Worker Aid Wizard | Estimate SSS/GSIS/Pag-IBIG/ECC/DOLE/OWWA benefits, SEnA unpaid wages, pensions, and OFW cases | `/manggagawa` (`Guide & Calculator` tab) | Itemized benefit/wage worksheet, regional desk guidance, and printable forms |
| Privacy & Encrypted Backup | Inspect local data guarantees, export/restore password-encrypted `.tulongph` backups, or wipe session | `/privacy` or Top Navigation privacy pill | Verified local-only storage, encrypted backup saved/restored, or full privacy wipe completed |
| Offline PWA Install & QR Poster | Install TulongPH to Android, iOS, or desktop home screen or download a printable monochrome A4 QR poster for community/barangay sharing | `/install` or Top Navigation install link | App installed as standalone PWA with 5 cached offline routes, or localized A4 QR poster PDF (`https://tulongph.vercel.app`) downloaded offline |
| Pisonet Wipe & Idle Guard | Delete all saved records manually or automatically after inactivity on shared computers | Top Navigation `Pisonet Wipe` modal / 13-min warning + 15-min auto-wipe | All `IndexedDB`, `localStorage`, `sessionStorage`, `CacheStorage`, and print blobs purged |

---

## Flow: Medical Triage & Aid Stacking

### Preconditions

- User has patient admission details, hospital name, and estimated or running hospital bill.

### Steps and system response

1. **User**: Visits `/` (default `Triage` tab) and completes Step 1 (Patient & Claimant Intake).
2. **System**: Validates required fields, persists draft locally in `IndexedDB`, and supports switching between 4 languages (`taglish`, `cebuano`, `ilocano`, `en`).
3. **User**: Enters hospital name, diagnosis/procedure, and running bill in Step 2.
4. **System**: Auto-completes hospital against 200+ verified public hospitals (detecting DOH-retained vs. LGU vs. private). The estimate applies VAT and Senior/PWD relief before a confirmed PhilHealth case rate. Z Benefits and other agency bands stay advisory.
5. **User**: Reviews Step 3 (Aid Stacking Roadmap), views contextual PhilHealth Point-of-Service (POS) / RA 11223 emergency guidance (when PhilHealth deduction is PHP 0 or PIN is blank) or Burial & Funeral Aid Stacking (supporting funeral-only cases without inventing hospital data, with a 1-tap handoff to the `'burial_aid'` sheet in Print Forms), optionally copies a safe, identifier-free checklist for Messenger/Viber/SMS via `ShareChecklistCard` (with funeral-specific text on funeral-only cases and keyboard-focused `<textarea>` fallback if clipboard access is blocked), or switches to `Print Forms`, `Directory`, or another pillar route without losing active tab, wizard step, or shared family context.
6. **System**: Displays deduction sequence, remaining balance, GL/treatment quota trackers, generic prescription guide, document checklist, and matched Malasakit desk details. User edits auto-sync shared household location, sector flags, and income to `SharedFamilyContext` across pillars, while per-route tab/step memory persists in `sessionStorage` and clears automatically on privacy wipe or encrypted backup restore.

### Alternate and failure paths

- **Zero Bill / Over-deduction**: If deductions cover the full bill, system displays zero remaining balance and clarifies that no further agency visits are needed.
- **Offline / Disconnected**: All calculations, directories, and PDF generation run 100% client-side using the `public/sw.js` cached app shell.

### Accessibility and device notes

- Multi-step wizard supports keyboard tab order and screen reader announcements.
- All touch targets strictly $\ge 44 \times 44\text{px}$; no text under 12px.

---

## Flow: Education & Worker Client Tabs

### Preconditions

- User navigates via the top pillar bar to `/edukasyon` or `/manggagawa`.

### Steps and system response

1. **User**: Completes the 3-step `Guide & Calculator` tab (school/degree or employer/wage/contribution intake).
2. **System**: Computes matched programs, persists session in `IndexedDB`, and offers 1-tap cross-pillar location/sector transfer. On `/edukasyon` Step 3, job-ready learners see an expanded First-Time Jobseeker Act (RA 11261) guide (collapsed for younger students) with copyable/printable A4 Annex A Barangay Certification & Annex B DOLE Form 2 Oath of Undertaking preparation worksheets (`first_time_jobseeker` in Print Forms, excluding vault attachments) and guidance into `/manggagawa?bridge=1`. On `/manggagawa` Step 3, job-loss, wage-claim, or non-remittance cases automatically surface the contextual 72-hour job-loss playbook, unremitted contributions complaint guide, and a copyable/printable DOLE Labor Advisory 06-20 HR Final Pay & COE follow-up letter with direct handoff to Print Forms (`demand_letter`).
3. **User**: Switches to the `Print Forms` client tab to attach `<2MB` documents from the unified 16-slot vault, select worksheets, download/share PDFs, or print.
4. **User**: Switches to the `Directory` client tab to filter schools, LGU scholarships, or regional DOLE/NLRC/OWWA/ECC/SSS/Pag-IBIG/GSIS desks across all 18 regions.

---

## Flow: Privacy Page & `.tulongph` Encrypted Backup / Restore

### Preconditions

- User is on a personal device (smartphone or home computer) managing multi-month medical, scholarship, or worker records and opens `/privacy`.

### Steps and system response

1. **User**: Navigates to `/privacy` from the top navigation privacy badge or footer.
2. **System**: Displays zero-server-leak guarantees, what stays on-device, and prominent Pisonet warnings advising against exporting backups on shared computers.
3. **Export**: User enters a strong passphrase and clicks export; `src/lib/encryptedBackup.ts` encrypts all local records with AES-GCM 256-bit + PBKDF2-SHA256 (100,000 iterations) and downloads a `.tulongph` file.
4. **Restore**: User selects a `.tulongph` file and enters the passphrase; the system acquires a cross-tab lease lock, journals a pre-restore rollback snapshot in `IndexedDB`, validates the schema, restores data, and reloads cleanly.

### Alternate and failure paths

- **Wrong Passphrase / Corrupted File**: Decryption fails cleanly with an inline error; existing local data remains untouched.
- **Interrupted Restore**: On next load, `recoverAbandonedRestore()` restores the pre-restore journal snapshot automatically so partial data is never leaked.

---

## Flow: Offline PWA Install (`/install`)

### Preconditions

- User wants reliable offline access in hospital corridors or areas with weak cellular signal.

### Steps and system response

1. **User**: Opens `/install` from the top navigation bar or footer.
2. **System**: Detects browser install capability (native `beforeinstallprompt` on supported Android/desktop browsers, or step-by-step Share -> Add to Home Screen instructions for iOS Safari) and shows offline cache readiness for all 5 shell routes.
3. **User**: Taps install or follows the device-specific steps, or clicks **Download A4 QR Poster** to save a localized low-ink monochrome PDF poster (`TulongPH-QR-Poster-<lang>.pdf`) containing an offline-generated ISO/IEC 18004 QR code pointing to `https://tulongph.vercel.app`.
4. **System**: Installs TulongPH as a standalone PWA backed by `public/sw.js` and serves both the inline `<svg>` QR preview and A4 PDF poster download completely offline once cached.

---

## Flow: Pisonet Data Wipe & Idle Privacy Guard

### Preconditions

- User has entered sensitive records on a public computer shop (pisonet) or shared hospital terminal.

### Manual wipe steps

1. **User**: Clicks the red `Pisonet Wipe` button in the sticky top `Navbar` (or on `/privacy`).
2. **System**: Opens `PisonetPrivacyDialog` explaining that all local records, uploaded documents, cached shell files, and print previews will be deleted.
3. **User**: Confirms deletion.
4. **System**: Executes `clearAllUserData()`—purging all `IndexedDB` stores, `localStorage`, `sessionStorage`, `CacheStorage` (via `CLEAR_CACHE` to `public/sw.js`), and active print `blob:` URLs/iframes (`src/lib/printLifecycle.ts`)—then reloads cleanly with `#privacy-cleared` confirmation.

### Automatic idle privacy guard (13-min warning / 15-min auto-wipe)

1. **System**: `IdlePrivacyGuard` tracks user activity (`pointerdown`, `keydown`, `input`, `scroll`) synchronized across open tabs via `BroadcastChannel` and `localStorage`.
2. **At 13 minutes of inactivity**: System displays a calm, high-contrast countdown warning banner giving the user 2 minutes to stay active (any interaction or clicking "Keep working" resets the timer across all tabs).
3. **At 15 minutes of inactivity**: If no activity occurs, system automatically invokes `clearAllUserData()`, wiping all local stores, caches, and active print blobs/iframes, and reloads to a clean state.

### Alternate and failure paths

- **User cancels manual wipe**: Modal closes with no changes to stored draft data.
- **Storage API error during wipe**: System alerts the user to clear browser site data manually before leaving the terminal.

---

## Open questions

- None at present.
