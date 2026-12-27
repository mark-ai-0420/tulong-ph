'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  AlertTriangle,
  MessageSquareText,
  Send,
  ShieldCheck,
  Square,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { CivicDialog } from '@/components/shared/CivicDialog';
import {
  ALLOWED_PILLARS,
  detectLikelyPii,
  MAX_HISTORY_TURNS,
  MAX_QUESTION_LENGTH,
  type AssistantMessage,
  type AssistantPillar,
  type PiiReason,
} from '@/lib/civicAssistantPrompt';
import type { Language } from '@/lib/i18n';

interface AssistantCopy {
  triggerLabel: string;
  triggerAria: string;
  title: string;
  privacyBadge: string;
  closeLabel: string;
  subtitle: string;
  consentTitle: string;
  consentBody: string;
  consentBullets: [string, string, string];
  consentAccept: string;
  offlineTitle: string;
  offlineBody: string;
  unconfiguredTitle: string;
  unconfiguredBody: string;
  unreachableTitle: string;
  unreachableBody: string;
  retryCheckLabel: string;
  checkingStatus: string;
  quickPromptsLabel: string;
  placeholder: string;
  sendLabel: string;
  stopLabel: string;
  clearLabel: string;
  piiWarningTitle: string;
  piiWarningBody: string;
  piiEditBtn: string;
  piiSendAnywayBtn: string;
  piiReasonLabels: Record<PiiReason, string>;
  disclaimer: string;
  userLabel: string;
  assistantLabel: string;
  streamingStatus: string;
  genericError: string;
  rateLimitedMsg: string;
  concurrentLimitMsg: string;
  budgetReachedMsg: string;
  promptBlockedMsg: string;
  starters: Record<'/' | '/edukasyon' | '/manggagawa', [string, string, string]>;
}

const copy: Record<Language, AssistantCopy> = {
  taglish: {
    triggerLabel: 'Magtanong (AI)',
    triggerAria: 'Buksan ang opt-in Civic Aid Q&A Assistant',
    title: 'Civic Aid Q&A Assistant',
    privacyBadge: 'Zero-PII Opt-In',
    closeLabel: 'Isara',
    subtitle: 'Opsyonal na gabay na naka-ground sa TulongPH. Hindi nito pinapalitan ang MSWD o opisyal na ahensya.',
    consentTitle: 'Bago magtanong online',
    consentBody: 'Upang maprotektahan ang inyong privacy, kailangan muna ang inyong pahintulot:',
    consentBullets: [
      'Hindi kailanman ina-upload ang inyong naka-save na form, bill, o dokumento.',
      'Ang tinayp na tanong lamang ang ipinapadala sa Gemini API (naka-off ang storage: store=false).',
      'Huwag ilagay ang buong pangalan, PhilHealth PIN, mobile number, email, o tirahan.',
    ],
    consentAccept: 'Naiintindihan ko, buksan ang Q&A',
    offlineTitle: 'Offline ka ngayon',
    offlineBody: 'Kailangan ng internet ang online Q&A. Gumagana pa rin nang 100% offline ang lahat ng calculator, direktoryo, at PDF packet sa TulongPH.',
    unconfiguredTitle: 'Hindi pa aktibo ang AI Q&A sa server na ito',
    unconfiguredBody: 'Walang naka-set na GEMINI_API_KEY sa deployment na ito. Magagamit pa rin nang libre at offline ang lahat ng calculator at gabay.',
    unreachableTitle: 'Hindi makakonekta sa Q&A server ngayon',
    unreachableBody: 'Nagkaroon ng pansamantalang problema sa koneksyon. Subukan ulit o gamitin muna ang mga offline calculator at gabay.',
    retryCheckLabel: 'Subukan ulit',
    checkingStatus: 'Sinusuri ang koneksyon ng Q&A...',
    quickPromptsLabel: 'Mga halimbawang tanong:',
    placeholder: 'Magtanong tungkol sa Malasakit, PCSO, scholarship, o DOLE (huwag maglagay ng pangalan o ID)...',
    sendLabel: 'Ipadala',
    stopLabel: 'Ihinto',
    clearLabel: 'Linisin',
    piiWarningTitle: 'May nakitang posibleng pribadong detalye',
    piiWarningBody: 'Para sa inyong kaligtasan, mas mabuting burahin muna ito bago ipadala:',
    piiEditBtn: 'I-edit muna',
    piiSendAnywayBtn: 'Ipadala pa rin',
    piiReasonLabels: {
      phone: 'mobile number',
      email: 'email address',
      philhealth_pin: 'PhilHealth PIN / 12-digit number',
      id_number: 'ID number',
    },
    disclaimer: 'Gabay lamang ito at hindi garantiya ng pag-apruba. 100% libre ang tulong ng gobyerno. Huwag magbayad sa fixer.',
    userLabel: 'Ikaw',
    assistantLabel: 'TulongPH Gabay',
    streamingStatus: 'Sumasagot...',
    genericError: 'Hindi maabot ang Gemini ngayon. Subukan ulit o gamitin ang mga offline calculator.',
    rateLimitedMsg: 'Maraming tanong sa maikling oras. Maghintay muna ng ilang segundo ({s}s) bago magtanong ulit. Gumagana pa rin nang offline ang mga calculator.',
    concurrentLimitMsg: 'Pakihintay muna matapos ang kasalukuyang sagot bago magpadala ng bagong tanong.',
    budgetReachedMsg: 'Naabot na ang limitasyon ng online Q&A ngayong araw. Magagamit pa rin nang 100% offline ang lahat ng calculator at gabay.',
    promptBlockedMsg: 'Tungkol lamang sa tulong medikal, edukasyon, at manggagawa sa Pilipinas ang sinasagot ng assistant na ito.',
    starters: {
      '/': [
        'Paano ang tamang pagkakasunod ng PhilHealth, Malasakit, at PCSO?',
        'Nasa private hospital kami. Anong tulong ang puwede naming lapitan?',
        'Ano ang karapatan namin sa promissory note sa RA 9439?',
      ],
      '/edukasyon': [
        'Ano ang pinagkaiba ng CHED TES, TDP, at DOST-SEI scholarship?',
        'Paano kumuha ng libreng barangay clearance bilang first-time jobseeker?',
        'Libre ba ang tuition sa SUC sa ilalim ng RA 10931?',
      ],
      '/manggagawa': [
        'Hindi pa nababayaran ang huling sahod ko. Paano mag-file ng DOLE SEnA?',
        'Ano ang 30-day rule sa final pay at 3-day rule sa COE?',
        'Saan pwedeng humingi ng tulong ang OFW na may problema sa kontrata?',
      ],
    },
  },
  cebuano: {
    triggerLabel: 'Pangutana (AI)',
    triggerAria: 'Ablihi ang opt-in Civic Aid Q&A Assistant',
    title: 'Civic Aid Q&A Assistant',
    privacyBadge: 'Zero-PII Opt-In',
    closeLabel: 'Sirad-i',
    subtitle: 'Opsyonal nga giya nga gibase sa TulongPH. Dili kini mopuli sa MSWD o opisyal nga ahensiya.',
    consentTitle: 'Sa dili pa mangutana online',
    consentBody: 'Aron mapanalipdan ang inyong privacy, palihog kumpirmaha una:',
    consentBullets: [
      'Dili gyud i-upload ang inyong natipig nga form, bill, o dokumento.',
      'Ang gi-type nga pangutana ra ang ipadala sa Gemini API (naka-off ang storage: store=false).',
      'Ayaw ibutang ang tibuok ngalan, PhilHealth PIN, numero sa telepono, email, o address.',
    ],
    consentAccept: 'Nakasabot ko, ablihi ang Q&A',
    offlineTitle: 'Offline ka karon',
    offlineBody: 'Nagkinahanglan og internet ang online Q&A. Nagpadayon gihapon nga 100% offline ang tanang calculator, direktoryo, ug PDF packet.',
    unconfiguredTitle: 'Dili pa aktibo ang AI Q&A niini nga server',
    unconfiguredBody: 'Walay naka-set nga GEMINI_API_KEY niini nga deployment. Magamit gihapon nga libre ang tanang offline calculator.',
    unreachableTitle: 'Dili makakonekta sa Q&A server karon',
    unreachableBody: 'Adunay temporaryo nga problema sa koneksyon. Sulayi pag-usab o gamita una ang offline calculators ug giya.',
    retryCheckLabel: 'Sulayi pag-usab',
    checkingStatus: 'Gisusi ang koneksyon sa Q&A...',
    quickPromptsLabel: 'Mga pananglitan nga pangutana:',
    placeholder: 'Pangutana bahin sa Malasakit, PCSO, scholarship, o DOLE (ayaw ibutang ang ngalan o ID)...',
    sendLabel: 'Ipadala',
    stopLabel: 'Hunong',
    clearLabel: 'Limpyohi',
    piiWarningTitle: 'Adunay nakitang posibleng pribadong detalye',
    piiWarningBody: 'Para sa inyong seguridad, maayo nga tangtangon una kini sa dili pa ipadala:',
    piiEditBtn: 'Usba una',
    piiSendAnywayBtn: 'Ipadala gihapon',
    piiReasonLabels: {
      phone: 'numero sa telepono',
      email: 'email address',
      philhealth_pin: 'PhilHealth PIN / 12-digit number',
      id_number: 'ID number',
    },
    disclaimer: 'Giya ra kini ug dili garantiya sa pag-apruba. 100% libre ang tabang sa gobyerno. Ayaw bayri ang fixer.',
    userLabel: 'Ikaw',
    assistantLabel: 'TulongPH Giya',
    streamingStatus: 'Nagtubag...',
    genericError: 'Dili maabot ang Gemini karon. Sulayi pag-usab o gamita ang offline calculators.',
    rateLimitedMsg: 'Daghan kaayong pangutana sa mubong panahon. Palihog paghulat og {s}s sa dili pa mangutana pag-usab. Magamit gihapon offline ang calculators.',
    concurrentLimitMsg: 'Palihog huwata una mahuman ang kasamtangang tubag sa dili pa mopadala og bag-ong pangutana.',
    budgetReachedMsg: 'Naabot na ang limitasyon sa online Q&A karong adlawa. Magamit gihapon nga 100% offline ang tanang calculator ug giya.',
    promptBlockedMsg: 'Bahin ra sa tabang medikal, edukasyon, ug mamumuo sa Pilipinas ang tubagon niini nga assistant.',
    starters: {
      '/': [
        'Unsa ang hustong han-ay sa PhilHealth, Malasakit, ug PCSO?',
        'Anaa mi sa private hospital. Unsang tabang ang among maduolan?',
        'Unsa ang among katungod sa promissory note ubos sa RA 9439?',
      ],
      '/edukasyon': [
        'Unsa ang kalainan sa CHED TES, TDP, ug DOST-SEI scholarship?',
        'Unsaon pagkuha og libreng dokumento para sa first-time jobseeker?',
        'Libre ba ang tuition sa SUC ubos sa RA 10931?',
      ],
      '/manggagawa': [
        'Wala pa mabayri akong katapusang sweldo. Unsaon pag-file og DOLE SEnA?',
        'Unsa ang 30-day rule sa final pay ug 3-day rule sa COE?',
        'Asa makapangayo og tabang ang OFW nga naay problema sa kontrata?',
      ],
    },
  },
  hil: {
    triggerLabel: 'Mamangkot (AI)',
    triggerAria: 'Buksan ang opt-in Civic Aid Q&A Assistant',
    title: 'Civic Aid Q&A Assistant',
    privacyBadge: 'Zero-PII Opt-In',
    closeLabel: 'Isara',
    subtitle: 'Opsyonal nga giya nga nakabase sa TulongPH. Indi ini magbulos sa MSWD ukon opisyal nga ahensya.',
    consentTitle: 'Antes mamangkot online',
    consentBody: 'Para maamligan ang inyo privacy, palihog kumpirmaha anay:',
    consentBullets: [
      'Indi gid i-upload ang inyo naka-save nga form, bill, ukon dokumento.',
      'Ang gin-type nga pamangkot lang ang ipadala sa Gemini API (naka-off ang storage: store=false).',
      'Indi pag-ibutang ang bug-os nga ngalan, PhilHealth PIN, numero sang telepono, email, ukon address.',
    ],
    consentAccept: 'Naintindihan ko, buksan ang Q&A',
    offlineTitle: 'Offline ka subong',
    offlineBody: 'Nagakinahanglan sang internet ang online Q&A. Nagagana gihapon nga 100% offline ang tanan nga calculator, direktoryo, kag PDF packet.',
    unconfiguredTitle: 'Indi pa aktibo ang AI Q&A sa sini nga server',
    unconfiguredBody: 'Wala sang naka-set nga GEMINI_API_KEY sa sini nga deployment. Magamit gihapon nga libre ang tanan nga offline calculator.',
    unreachableTitle: 'Indi makakonekta sa Q&A server subong',
    unreachableBody: 'May temporaryo nga problema sa koneksyon. Tilawi liwat ukon gamita anay ang offline calculators kag giya.',
    retryCheckLabel: 'Tilawi liwat',
    checkingStatus: 'Ginausisa ang koneksyon sang Q&A...',
    quickPromptsLabel: 'Mga halimbawa nga pamangkot:',
    placeholder: 'Mamangkot parte sa Malasakit, PCSO, scholarship, ukon DOLE (indi magbutang sang ngalan ukon ID)...',
    sendLabel: 'Ipadala',
    stopLabel: 'Untaton',
    clearLabel: 'Tinluan',
    piiWarningTitle: 'May nakita nga posible nga pribado nga detalye',
    piiWarningBody: 'Para sa inyo seguridad, mas maayo nga kakason anay ini antes ipadala:',
    piiEditBtn: 'I-edit anay',
    piiSendAnywayBtn: 'Ipadala gihapon',
    piiReasonLabels: {
      phone: 'numero sang telepono',
      email: 'email address',
      philhealth_pin: 'PhilHealth PIN / 12-digit number',
      id_number: 'ID number',
    },
    disclaimer: 'Giya lang ini kag indi garantiya sang pag-apruba. 100% libre ang bulig sang gobyerno. Indi magbayad sa fixer.',
    userLabel: 'Ikaw',
    assistantLabel: 'TulongPH Giya',
    streamingStatus: 'Nagasabat...',
    genericError: 'Indi maabot ang Gemini subong. Tilawi liwat ukon gamita ang offline calculators.',
    rateLimitedMsg: 'Madamo nga pamangkot sa malip-ot nga tion. Palihog maghulat sang {s}s antes mamangkot liwat. Nagagana gihapon offline ang calculators.',
    concurrentLimitMsg: 'Palihog hulata anay matapos ang subong nga sabat antes magpadala sang bag-o nga pamangkot.',
    budgetReachedMsg: 'Nalambot na ang limitasyon sang online Q&A subong nga adlaw. Magamit gihapon nga 100% offline ang tanan nga calculator kag giya.',
    promptBlockedMsg: 'Parte lang sa bulig medikal, edukasyon, kag mamumugon sa Pilipinas ang ginasabat sang sini nga assistant.',
    starters: {
      '/': [
        'Paano ang husto nga pagkasunod sang PhilHealth, Malasakit, kag PCSO?',
        'Yara kami sa private hospital. Anong bulig ang pwede namon kadtuan?',
        'Ano ang amon kinamatarong sa promissory note sa RA 9439?',
      ],
      '/edukasyon': [
        'Ano ang kinalain sang CHED TES, TDP, kag DOST-SEI scholarship?',
        'Paano magkuha sang libre nga clearance bilang first-time jobseeker?',
        'Libre bala ang tuition sa SUC sa idalom sang RA 10931?',
      ],
      '/manggagawa': [
        'Wala pa nabayaran ang ulihi ko nga sweldo. Paano mag-file sang DOLE SEnA?',
        'Ano ang 30-day rule sa final pay kag 3-day rule sa COE?',
        'Diin pwede mangayo sang bulig ang OFW nga may problema sa kontrata?',
      ],
    },
  },
  war: {
    triggerLabel: 'Pakiana (AI)',
    triggerAria: 'Abrigi an opt-in Civic Aid Q&A Assistant',
    title: 'Civic Aid Q&A Assistant',
    privacyBadge: 'Zero-PII Opt-In',
    closeLabel: 'Sira',
    subtitle: 'Opsyonal nga giya nga nakabase ha TulongPH. Diri ini magsasaliwan ha MSWD o opisyal nga ahensya.',
    consentTitle: 'Antes magpakiana online',
    consentBody: 'Para maprotektahan an iyo privacy, alayon kumpirmaha anay:',
    consentBullets: [
      'Diri gud ig-uupload an iyo naka-save nga form, bill, o dokumento.',
      'An igin-type nga pakiana la an ipapadara ha Gemini API (naka-off an storage: store=false).',
      'Ayaw igbutang an bug-os nga ngaran, PhilHealth PIN, numero han telepono, email, o address.',
    ],
    consentAccept: 'Nasabot ako, abrigi an Q&A',
    offlineTitle: 'Offline ka yana',
    offlineBody: 'Kinahanglan hin internet an online Q&A. Nagtatrabaho la gihap nga 100% offline an ngatanan nga calculator, direktoryo, ngan PDF packet.',
    unconfiguredTitle: 'Diri pa aktibo an AI Q&A hini nga server',
    unconfiguredBody: 'Waray naka-set nga GEMINI_API_KEY hini nga deployment. Magagamit la gihap nga libre an ngatanan nga offline calculator.',
    unreachableTitle: 'Diri nakakakonekta ha Q&A server yana',
    unreachableBody: 'May temporaryo nga problema ha koneksyon. Sarihi utro o gamita anay an offline calculators ngan giya.',
    retryCheckLabel: 'Sarihi utro',
    checkingStatus: 'Ginsususi an koneksyon han Q&A...',
    quickPromptsLabel: 'Mga ehemplo nga pakiana:',
    placeholder: 'Magpakiana parte ha Malasakit, PCSO, scholarship, o DOLE (ayaw pagbutang hin ngaran o ID)...',
    sendLabel: 'Ipadara',
    stopLabel: 'Undang',
    clearLabel: 'Limpyohi',
    piiWarningTitle: 'May nakita nga posible nga pribado nga detalye',
    piiWarningBody: 'Para ha iyo seguridad, mas maopay nga tangtangon anay ini antes ipadara:',
    piiEditBtn: 'I-edit anay',
    piiSendAnywayBtn: 'Ipadara la gihap',
    piiReasonLabels: {
      phone: 'numero han telepono',
      email: 'email address',
      philhealth_pin: 'PhilHealth PIN / 12-digit number',
      id_number: 'ID number',
    },
    disclaimer: 'Giya la ini ngan diri garantiya han pag-apruba. 100% libre an bulig han gobyerno. Ayaw pagbayad ha fixer.',
    userLabel: 'Ikaw',
    assistantLabel: 'TulongPH Giya',
    streamingStatus: 'Nabaton...',
    genericError: 'Diri maabot an Gemini yana. Sarihi utro o gamita an offline calculators.',
    rateLimitedMsg: 'Damu nga pakiana ha halipot nga oras. Alayon paghulat hin {s}s antes magpakiana utro. Nagtatrabaho la gihap offline an calculators.',
    concurrentLimitMsg: 'Alayon hulata anay mahuman an yana nga baton antes magpadara hin bag-o nga pakiana.',
    budgetReachedMsg: 'Naabot na an limitasyon han online Q&A yana nga adlaw. Magagamit la gihap nga 100% offline an ngatanan nga calculator ngan giya.',
    promptBlockedMsg: 'Parte la ha bulig medikal, edukasyon, ngan trabahador ha Pilipinas an ginbabaton hini nga assistant.',
    starters: {
      '/': [
        'Paano an husto nga pagkasunod han PhilHealth, Malasakit, ngan PCSO?',
        'Aada kami ha private hospital. Ano nga bulig an pwede namon duokon?',
        'Ano an amon katungod ha promissory note ha RA 9439?',
      ],
      '/edukasyon': [
        'Ano an kaibahan han CHED TES, TDP, ngan DOST-SEI scholarship?',
        'Paano kumuha hin libre nga clearance komo first-time jobseeker?',
        'Libre ba an tuition ha SUC ha ilarom han RA 10931?',
      ],
      '/manggagawa': [
        'Waray pa baydi an urhi ko nga sweldo. Paano mag-file hin DOLE SEnA?',
        'Ano an 30-day rule ha final pay ngan 3-day rule ha COE?',
        'Diin pwede mangaro hin bulig an OFW nga may problema ha kontrata?',
      ],
    },
  },
  ilocano: {
    triggerLabel: 'Saludsod (AI)',
    triggerAria: 'Lukatan ti opt-in Civic Aid Q&A Assistant',
    title: 'Civic Aid Q&A Assistant',
    privacyBadge: 'Zero-PII Opt-In',
    closeLabel: 'Irikep',
    subtitle: 'Opsional a giya a naibasar iti TulongPH. Saan a suktan ti MSWD wenno opisial nga ahensia.',
    consentTitle: 'Sakbay nga agsaludsod online',
    consentBody: 'Tapno masaluadan ti privasiayo, pangngaasi a pasingkedan pay:',
    consentBullets: [
      'Saan a pulos ma-upload dagiti naidulin a form, bill, wenno dokumentoyo.',
      'Ti laeng nai-type a saludsod ti maipatulod iti Gemini API (nakapatay ti storage: store=false).',
      'Saanyo nga ikabil ti sibubukel a nagan, PhilHealth PIN, numero ti telepono, email, wenno address.',
    ],
    consentAccept: 'Maawatak, lukatan ti Q&A',
    offlineTitle: 'Offline-ka ita',
    offlineBody: 'Masapul ti internet ti online Q&A. Agandar pay laeng a 100% offline amin a calculator, direktoryo, ken PDF packet.',
    unconfiguredTitle: 'Saan pay nga aktibo ti AI Q&A itoy a server',
    unconfiguredBody: 'Awan ti naka-set a GEMINI_API_KEY itoy a deployment. Mausar pay laeng a libre amin nga offline calculator.',
    unreachableTitle: 'Saan a makakonekta iti Q&A server ita',
    unreachableBody: 'Adda temporario a parikut iti koneksion. Padasen manen wenno usaren pay dagiti offline calculator ken giya.',
    retryCheckLabel: 'Padasen manen',
    checkingStatus: 'Sukimaten ti koneksion ti Q&A...',
    quickPromptsLabel: 'Pagarigan a saludsod:',
    placeholder: 'Agsaludsod maipapan iti Malasakit, PCSO, scholarship, wenno DOLE (awan ti nagan wenno ID)...',
    sendLabel: 'Ipatulod',
    stopLabel: 'Isardeng',
    clearLabel: 'Dalusan',
    piiWarningTitle: 'Adda nakita a posible a pribado a detalye',
    piiWarningBody: 'Para iti kinatalgedyo, nasaysayaat nga ikkaten pay daytoy sakbay nga ipatulod:',
    piiEditBtn: 'Balbaliwan pay',
    piiSendAnywayBtn: 'Ipatulod latta',
    piiReasonLabels: {
      phone: 'numero ti telepono',
      email: 'email address',
      philhealth_pin: 'PhilHealth PIN / 12-digit number',
      id_number: 'ID number',
    },
    disclaimer: 'Giya laeng daytoy ken saan a garantiya iti pannakaaprubar. 100% libre ti tulong ti gobyerno. Saan nga agbayad iti fixer.',
    userLabel: 'Sika',
    assistantLabel: 'TulongPH Giya',
    streamingStatus: 'Sumungbat...',
    genericError: 'Saan a madanon ti Gemini ita. Padasen manen wenno usaren dagiti offline calculator.',
    rateLimitedMsg: 'Adu unay a saludsod iti ababa nga oras. Pangngaasi nga aguray iti {s}s sakbay nga agsaludsod manen. Agandar latta offline dagiti calculator.',
    concurrentLimitMsg: 'Pangngaasi nga urayen a malpas ti agdama a sungbat sakbay nga agipatulod iti baro a saludsod.',
    budgetReachedMsg: 'Nadanonen ti limitasion ti online Q&A itoy nga aldaw. Mausar latta a 100% offline amin a calculator ken giya.',
    promptBlockedMsg: 'Maipapan laeng iti tulong medikal, edukasion, ken mangmangged iti Pilipinas ti sungbatan daytoy nga assistant.',
    starters: {
      '/': [
        'Kasano ti umiso a panagsasaruno ti PhilHealth, Malasakit, ken PCSO?',
        'Addakami iti private hospital. Ania a tulong ti mabalinmi a pagkiddawan?',
        'Ania ti karbenganmi iti promissory note iti baba ti RA 9439?',
      ],
      '/edukasyon': [
        'Ania ti pagdumaan ti CHED TES, TDP, ken DOST-SEI scholarship?',
        'Kasano ti agala iti libre a clearance kas first-time jobseeker?',
        'Libre kadi ti tuition iti SUC iti baba ti RA 10931?',
      ],
      '/manggagawa': [
        'Saan pay a nabayadan ti maudi a sueldok. Kasano ti ag-file iti DOLE SEnA?',
        'Ania ti 30-day rule iti final pay ken 3-day rule iti COE?',
        'Sadino ti mabalin a pagkiddawan ti tulong ti OFW nga adda parikutna iti kontrata?',
      ],
    },
  },
  en: {
    triggerLabel: 'Ask Q&A (AI)',
    triggerAria: 'Open opt-in Civic Aid Q&A Assistant',
    title: 'Civic Aid Q&A Assistant',
    privacyBadge: 'Zero-PII Opt-In',
    closeLabel: 'Close',
    subtitle: 'Optional guidance grounded in TulongPH. Does not replace MSWD or official agency review.',
    consentTitle: 'Before asking online',
    consentBody: 'To protect your privacy, please confirm before sending any question:',
    consentBullets: [
      'Your saved forms, hospital bills, and uploaded documents are never sent.',
      'Only the question you type is sent to the Gemini API (storage disabled: store=false).',
      'Do not include full names, PhilHealth PINs, mobile numbers, emails, or addresses.',
    ],
    consentAccept: 'I understand, open Q&A',
    offlineTitle: 'You are currently offline',
    offlineBody: 'Online Q&A needs an internet connection. All TulongPH calculators, directories, and PDF packets still work 100% offline.',
    unconfiguredTitle: 'AI Q&A is not configured on this server',
    unconfiguredBody: 'No GEMINI_API_KEY is set for this deployment. All offline calculators and guides remain free and available.',
    unreachableTitle: 'Could not reach the Q&A server right now',
    unreachableBody: 'There was a temporary connection issue. Retry below or keep using the offline calculators and guides.',
    retryCheckLabel: 'Retry connection',
    checkingStatus: 'Checking Q&A availability...',
    quickPromptsLabel: 'Try a sample question:',
    placeholder: 'Ask about Malasakit, PCSO, scholarships, or DOLE (no names or ID numbers)...',
    sendLabel: 'Send',
    stopLabel: 'Stop',
    clearLabel: 'Clear',
    piiWarningTitle: 'Possible personal detail detected',
    piiWarningBody: 'For your safety, please consider removing this before sending:',
    piiEditBtn: 'Edit first',
    piiSendAnywayBtn: 'Send anyway',
    piiReasonLabels: {
      phone: 'mobile number',
      email: 'email address',
      philhealth_pin: 'PhilHealth PIN / 12-digit number',
      id_number: 'ID number',
    },
    disclaimer: 'Informational guidance only, not a guarantee of eligibility or funding. Government aid is 100% free. Never pay fixers.',
    userLabel: 'You',
    assistantLabel: 'TulongPH Guide',
    streamingStatus: 'Responding...',
    genericError: 'Unable to reach Gemini right now. Please try again or use the offline calculators.',
    rateLimitedMsg: 'Too many questions sent in a short time. Please wait {s}s before asking again. All offline calculators remain available.',
    concurrentLimitMsg: 'Please wait for the current answer to finish before sending another question.',
    budgetReachedMsg: 'Daily online Q&A capacity has been reached. All calculators and guides remain 100% available offline.',
    promptBlockedMsg: 'This assistant only answers questions about Philippine medical, education, and worker assistance.',
    starters: {
      '/': [
        'What is the deduction order for PhilHealth, Malasakit, and PCSO?',
        'We are in a private hospital. What financial assistance can we pursue?',
        'What are our rights to a promissory note under RA 9439?',
      ],
      '/edukasyon': [
        'What is the difference between CHED TES, TDP, and DOST-SEI scholarships?',
        'How do I get free clearances as a first-time jobseeker?',
        'Is tuition free in SUCs under RA 10931?',
      ],
      '/manggagawa': [
        'My final pay is unpaid. How do I file a DOLE SEnA request?',
        'What is the 30-day final pay rule and 3-day COE rule?',
        'Where can an OFW seek help for a contract or repatriation issue?',
      ],
    },
  },
};

function resolvePillar(pathname: string | null): AssistantPillar {
  if (!pathname) return '/';
  return ALLOWED_PILLARS.find((allowed) => allowed === pathname) ?? '/';
}

function resolveStarterKey(pathname: string | null): '/' | '/edukasyon' | '/manggagawa' {
  if (pathname === '/edukasyon') return '/edukasyon';
  if (pathname === '/manggagawa') return '/manggagawa';
  return '/';
}

function renderMessageText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={index} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={index}>{part}</React.Fragment>;
  });
}

export function CivicAidAssistant({ language }: { language: Language }) {
  const pathname = usePathname();
  const text = copy[language];
  const [open, setOpen] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [serverStatus, setServerStatus] = useState<'idle' | 'configured' | 'unconfigured' | 'unreachable'>('idle');
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [piiWarningReasons, setPiiWarningReasons] = useState<PiiReason[] | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const cooldownTimerRef = useRef<number | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const syncOnline = () => {
      const online = typeof navigator === 'undefined' ? true : navigator.onLine;
      setIsOnline(online);
      if (online) {
        setServerStatus((prev) => (prev === 'unreachable' ? 'idle' : prev));
      }
    };
    syncOnline();
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  useEffect(() => {
    const resetOnWipe = () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      setIsStreaming(false);
      setMessages([]);
      setDraft('');
      setConsentAccepted(false);
      setErrorMessage(null);
      setPiiWarningReasons(null);
      setOpen(false);
    };
    window.addEventListener('tulongph-data-cleared', resetOnWipe);
    return () => window.removeEventListener('tulongph-data-cleared', resetOnWipe);
  }, []);

  useEffect(() => {
    if (!open || !isOnline || serverStatus !== 'idle') return;
    let active = true;
    fetch('/api/assistant', { method: 'GET', cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`availability_http_${res.status}`);
        }
        return (await res.json()) as { configured?: boolean };
      })
      .then((data) => {
        if (!active) return;
        setServerStatus(data.configured ? 'configured' : 'unconfigured');
      })
      .catch(() => {
        if (!active) return;
        setServerStatus('unreachable');
      });
    return () => {
      active = false;
    };
  }, [open, isOnline, serverStatus]);

  useEffect(() => {
    if (!open) return;
    const minimizeOnWindowBlur = () => setOpen(false);
    const minimizeOnHidden = () => {
      if (document.hidden) setOpen(false);
    };
    window.addEventListener('blur', minimizeOnWindowBlur);
    document.addEventListener('visibilitychange', minimizeOnHidden);
    return () => {
      window.removeEventListener('blur', minimizeOnWindowBlur);
      document.removeEventListener('visibilitychange', minimizeOnHidden);
    };
  }, [open]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      if (cooldownTimerRef.current !== null) {
        window.clearTimeout(cooldownTimerRef.current);
        cooldownTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isStreaming]);

  const stopStreaming = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
  };

  const clearChat = () => {
    stopStreaming();
    setMessages([]);
    setErrorMessage(null);
    setPiiWarningReasons(null);
    setDraft('');
  };

  const handleClose = () => {
    setOpen(false);
  };

  const sendQuestion = async (rawQuestion: string, skipPiiCheck = false) => {
    const question = rawQuestion.trim();
    if (!question || isStreaming || !consentAccepted || !isOnline) return;
    if (cooldownTimerRef.current !== null) {
      setErrorMessage(text.rateLimitedMsg.replace('{s}', '2'));
      return;
    }
    if (question.length > MAX_QUESTION_LENGTH) {
      setErrorMessage(`Max ${MAX_QUESTION_LENGTH} characters.`);
      return;
    }

    if (!skipPiiCheck) {
      const piiCheck = detectLikelyPii(question);
      if (piiCheck.hasLikelyPii) {
        setPiiWarningReasons(piiCheck.reasons);
        return;
      }
    }

    cooldownTimerRef.current = window.setTimeout(() => {
      cooldownTimerRef.current = null;
    }, 2000);
    setPiiWarningReasons(null);
    setErrorMessage(null);
    const historySnapshot = messages.slice(-MAX_HISTORY_TURNS);
    setMessages((prev) => [...prev, { role: 'user', text: question }, { role: 'assistant', text: '' }]);
    setDraft('');
    setIsStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          language,
          pillar: resolvePillar(pathname),
          history: historySnapshot,
          consentAccepted: true,
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        const errData = (await response.json().catch(() => null)) as {
          error?: string;
          message?: string;
          retryAfterSeconds?: number;
        } | null;
        if (response.status === 503) {
          if (errData?.error === 'not_configured' || errData?.error === 'disabled') {
            setServerStatus('unconfigured');
            throw new Error(text.unconfiguredBody);
          }
          setServerStatus('unreachable');
          throw new Error(errData?.message || text.unreachableBody);
        }
        if (response.status === 429) {
          if (errData?.error === 'budget_exhausted') {
            throw new Error(text.budgetReachedMsg);
          }
          if (errData?.error === 'concurrent_limit') {
            throw new Error(text.concurrentLimitMsg);
          }
          const retrySeconds = errData?.retryAfterSeconds ?? 10;
          throw new Error(text.rateLimitedMsg.replace('{s}', String(retrySeconds)));
        }
        if (errData?.error === 'prompt_blocked') {
          throw new Error(text.promptBlockedMsg);
        }
        throw new Error(errData?.message || text.genericError);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const chunk of events) {
          const lines = chunk.split('\n');
          for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            const jsonText = line.slice(5).trim();
            if (!jsonText) continue;
            const payload = JSON.parse(jsonText) as { type?: string; text?: string; message?: string };
            if (payload.type === 'delta' && payload.text) {
              setMessages((prev) => {
                if (!prev.length) return prev;
                const next = [...prev];
                const last = next[next.length - 1];
                if (last.role === 'assistant') {
                  next[next.length - 1] = { ...last, text: last.text + payload.text };
                }
                return next;
              });
            } else if (payload.type === 'error') {
              throw new Error(payload.message || text.genericError);
            }
          }
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      const message = error instanceof Error && error.message ? error.message : text.genericError;
      setErrorMessage(message);
      setMessages((prev) => {
        if (!prev.length) return prev;
        const last = prev[prev.length - 1];
        if (last.role === 'assistant' && !last.text.trim()) {
          return prev.slice(0, -1);
        }
        return prev;
      });
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void sendQuestion(draft);
  };

  const starters = text.starters[resolveStarterKey(pathname)];

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setServerStatus((prev) => (prev === 'unreachable' ? 'idle' : prev));
          setOpen(true);
        }}
        aria-label={text.triggerAria}
        className="fixed bottom-4 right-4 z-40 print:hidden bg-blue-900 hover:bg-blue-800 text-white min-h-[44px] h-11 px-4 rounded-xl font-bold text-xs sm:text-sm shadow-md border border-blue-950/20 inline-flex items-center gap-2 transition-colors focus-ring cursor-pointer"
      >
        <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{text.triggerLabel}</span>
      </button>

      <CivicDialog
        open={open}
        onClose={handleClose}
        titleId="civic-assistant-title"
        descriptionId="civic-assistant-desc"
        className="fixed inset-0 m-auto w-[calc(100%_-_24px)] max-w-2xl max-h-[calc(100dvh_-_24px)] open:flex open:flex-col overflow-hidden rounded-2xl border border-[#E2DFD6] bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/60"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E2DFD6] bg-[#FAF9F5] px-5 py-4 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="civic-assistant-title" className="text-base sm:text-lg font-bold text-slate-900">
                {text.title}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {text.privacyBadge}
              </span>
            </div>
            <p id="civic-assistant-desc" className="text-xs text-slate-600 leading-relaxed">
              {text.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={text.closeLabel}
            className="min-h-[44px] min-w-[44px] p-2.5 inline-flex items-center justify-center rounded-xl border border-[#E2DFD6] bg-white hover:bg-stone-50 text-slate-700 focus-ring cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {!isOnline && (
            <div className="rounded-xl bg-[#F3F2EC] border border-[#E2DFD6] border-l-4 border-l-blue-900 p-4 text-xs sm:text-sm text-slate-800 flex items-start gap-3">
              <WifiOff className="w-5 h-5 text-blue-900 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-bold text-slate-900">{text.offlineTitle}</p>
                <p className="text-slate-700 leading-relaxed">{text.offlineBody}</p>
              </div>
            </div>
          )}

          {isOnline && serverStatus === 'idle' && (
            <p className="text-xs text-slate-600 font-medium">{text.checkingStatus}</p>
          )}

          {isOnline && serverStatus === 'unconfigured' && (
            <div className="rounded-xl bg-[#F3F2EC] border border-[#E2DFD6] border-l-4 border-l-blue-900 p-4 text-xs sm:text-sm text-slate-800 space-y-1">
              <p className="font-bold text-slate-900">{text.unconfiguredTitle}</p>
              <p className="text-slate-700 leading-relaxed">{text.unconfiguredBody}</p>
            </div>
          )}

          {isOnline && serverStatus === 'unreachable' && (
            <div className="rounded-xl bg-[#F3F2EC] border border-[#E2DFD6] border-l-4 border-l-blue-900 p-4 text-xs sm:text-sm text-slate-800 space-y-2.5">
              <div className="space-y-1">
                <p className="font-bold text-slate-900">{text.unreachableTitle}</p>
                <p className="text-slate-700 leading-relaxed">{text.unreachableBody}</p>
              </div>
              <button
                type="button"
                onClick={() => setServerStatus('idle')}
                className="min-h-[44px] h-11 px-4 rounded-xl border border-[#E2DFD6] bg-white hover:bg-stone-50 text-xs font-bold text-slate-900 focus-ring cursor-pointer"
              >
                {text.retryCheckLabel}
              </button>
            </div>
          )}

          {!consentAccepted ? (
            <div className="rounded-xl border border-[#E2DFD6] bg-[#FAF9F5] p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <ShieldCheck className="w-5 h-5 text-emerald-800 shrink-0" aria-hidden="true" />
                <span>{text.consentTitle}</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{text.consentBody}</p>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-700 list-disc pl-5 leading-relaxed">
                {text.consentBullets.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => {
                  setConsentAccepted(true);
                  window.setTimeout(() => inputRef.current?.focus(), 0);
                }}
                className="w-full sm:w-auto min-h-[44px] h-11 px-5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs sm:text-sm transition-colors focus-ring cursor-pointer"
              >
                {text.consentAccept}
              </button>
            </div>
          ) : (
            <>
              {messages.length === 0 && (
                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-slate-700">{text.quickPromptsLabel}</p>
                  <div className="grid gap-2">
                    {starters.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={!isOnline || serverStatus === 'unconfigured' || serverStatus === 'unreachable' || isStreaming}
                        onClick={() => void sendQuestion(prompt)}
                        className="w-full min-h-[44px] text-left px-4 py-2.5 rounded-xl border border-[#E2DFD6] bg-white hover:bg-stone-50 disabled:opacity-50 disabled:cursor-not-allowed text-xs sm:text-sm font-medium text-slate-800 transition-colors focus-ring cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.length > 0 && (
                <div className="space-y-3" aria-live="polite">
                  {messages.map((msg, index) => (
                    <div
                      key={`${msg.role}-${index}`}
                      className={
                        msg.role === 'user'
                          ? 'ml-auto max-w-[90%] rounded-2xl bg-blue-900 px-4 py-3 text-xs sm:text-sm text-white'
                          : 'mr-auto max-w-[95%] rounded-2xl border border-[#E2DFD6] bg-[#FAF9F5] px-4 py-3 text-xs sm:text-sm text-slate-800'
                      }
                    >
                      <p className={`text-xs font-bold mb-1 ${msg.role === 'user' ? 'text-blue-100' : 'text-slate-600'}`}>
                        {msg.role === 'user' ? text.userLabel : text.assistantLabel}
                      </p>
                      <p className="whitespace-pre-wrap break-words leading-relaxed">
                        {msg.text
                          ? msg.role === 'assistant'
                            ? renderMessageText(msg.text)
                            : msg.text
                          : isStreaming && index === messages.length - 1
                            ? text.streamingStatus
                            : ''}
                      </p>
                    </div>
                  ))}
                  <div ref={transcriptEndRef} />
                </div>
              )}

              {piiWarningReasons && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs sm:text-sm text-amber-900 space-y-2.5"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="space-y-1">
                      <p className="font-bold">{text.piiWarningTitle}</p>
                      <p className="leading-relaxed">
                        {text.piiWarningBody}{' '}
                        <span className="font-semibold">
                          {piiWarningReasons.map((reason) => text.piiReasonLabels[reason]).join(', ')}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPiiWarningReasons(null);
                        inputRef.current?.focus();
                      }}
                      className="min-h-[44px] h-11 px-4 rounded-xl border border-amber-300 bg-white hover:bg-amber-100/60 text-xs font-bold text-amber-900 focus-ring cursor-pointer"
                    >
                      {text.piiEditBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => void sendQuestion(draft, true)}
                      className="min-h-[44px] h-11 px-4 rounded-xl border border-[#E2DFD6] bg-white hover:bg-stone-50 text-xs font-semibold text-slate-800 focus-ring cursor-pointer"
                    >
                      {text.piiSendAnywayBtn}
                    </button>
                  </div>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-800 leading-relaxed"
                >
                  {errorMessage}
                </div>
              )}
            </>
          )}
        </div>

        <div className="border-t border-[#E2DFD6] bg-white px-5 py-3.5 space-y-2.5 shrink-0">
          {consentAccepted && (
            <form onSubmit={handleSubmit} className="space-y-2">
              <label htmlFor="civic-assistant-input" className="sr-only">
                {text.placeholder}
              </label>
              <textarea
                ref={inputRef}
                id="civic-assistant-input"
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (piiWarningReasons) setPiiWarningReasons(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void sendQuestion(draft);
                  }
                }}
                maxLength={MAX_QUESTION_LENGTH}
                rows={2}
                disabled={!isOnline || serverStatus === 'unconfigured' || isStreaming}
                placeholder={text.placeholder}
                className="w-full min-h-[56px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-500 disabled:bg-stone-100 disabled:text-slate-500 focus-ring resize-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={clearChat}
                    disabled={messages.length === 0 && !draft}
                    className="min-h-[44px] h-11 px-3.5 rounded-xl border border-[#E2DFD6] bg-white hover:bg-stone-50 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 focus-ring cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {text.clearLabel}
                  </button>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {draft.length}/{MAX_QUESTION_LENGTH}
                  </span>
                </div>
                {isStreaming ? (
                  <button
                    type="button"
                    onClick={stopStreaming}
                    className="min-h-[44px] h-11 px-4 rounded-xl border border-[#E2DFD6] bg-white hover:bg-stone-50 text-xs sm:text-sm font-bold text-slate-900 inline-flex items-center gap-1.5 focus-ring cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {text.stopLabel}
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!isOnline || serverStatus === 'unconfigured' || serverStatus === 'unreachable' || !draft.trim()}
                    className="min-h-[44px] h-11 px-5 rounded-xl bg-blue-900 hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors focus-ring cursor-pointer"
                  >
                    <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {text.sendLabel}
                  </button>
                )}
              </div>
            </form>
          )}
          <p className="text-xs text-slate-600 leading-relaxed">{text.disclaimer}</p>
        </div>
      </CivicDialog>
    </>
  );
}
