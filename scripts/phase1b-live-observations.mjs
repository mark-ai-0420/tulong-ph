export const PHASE_1B_LIVE_OBSERVATIONS = [
  {
    id: 'scholarship-sources-and-paranaque',
    action: 'Open each local scholarship source link, then search city-only matches for Parañaque.',
    expected: 'The source page opens. Parañaque does not appear as a city-wide award. The district row stays a referral, and the national figure is not shown as the local grant.',
  },
  {
    id: 'ambiguous-dialysis-roadmap-print',
    action: 'Enter kidney dialysis, hemoglobin, a negated hemodialysis note, and hemodialysis plus APD. Open the localized roadmap and the printed tracker.',
    expected: 'None of those cases deducts 6350 or shows a 156-session hemodialysis quota. An identified hemodialysis session still shows 6350 and the 156-session package year.',
  },
  {
    id: 'z-terms-versus-overview',
    action: 'Open kidney transplant, a combined kidney transplant and APD diagnosis, and a non-revised cancer package.',
    expected: 'Kidney and heart guidance names December 6, 2026 and says the benefits-table amount was not verified under the revised circular. It does not show a peso range as the current term. APD guidance uses the peritoneal package only.',
  },
  {
    id: 'fractional-post-relief-cap',
    action: 'Compute a Senior or PWD bill whose post-relief balance is a positive fraction below 6350, with an identified hemodialysis session.',
    expected: 'The PhilHealth line equals the post-relief balance, not 6350 and not the gross bill.',
  },
  {
    id: 'old-balance-and-manual-override-exports',
    action: 'Restore an old automatic pneumonia deduction, then type a manual PhilHealth amount. Open the HTML checklist, the PDF packet, and the share text.',
    expected: 'The restored automatic amount keeps its entered value and says to check the hospital bill. The manual amount is deducted without that caveat and without the old matched-condition label.',
  },
];
