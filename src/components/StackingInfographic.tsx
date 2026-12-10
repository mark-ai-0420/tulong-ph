'use client';

import React from 'react';
import {
  Layers,
  ShieldCheck,
  AlertTriangle,
  Info,
  ArrowRight,
} from 'lucide-react';
import type { Language } from '@/lib/i18n';

interface StackingInfographicProps {
  language: Language;
  onSelectTab?: (tab: 'triage' | 'print_forms' | 'directory') => void;
}

type LayerCopy = [
  title: string,
  badge: string,
  subtitle: string,
  coverage: string,
  advisory: string,
];

type ComparisonCopy = [title: string, badge: string, description: string];

const copy: Record<Language, {
  banner: string;
  references: string;
  title: string;
  intro: string;
  coverageLabel: string;
  advisoryLabel: string;
  layers: [LayerCopy, LayerCopy, LayerCopy, LayerCopy, LayerCopy];
  duplicateTitle: string;
  duplicateIntro: string;
  comparisons: [ComparisonCopy, ComparisonCopy, ComparisonCopy];
  reminder: string;
  actionIntro: string;
  triage: string;
  print: string;
}> = {
  taglish: {
    banner: 'Independiyenteng gabay ng TulongPH',
    references: 'Mga sanggunian: RA 11463, RA 9994, GAA 2026',
    title: 'Paano mababawasan ang bayarin sa ospital',
    intro: 'Ito ang pagkakasunod-sunod ng pagtatanong sa mga desk, hindi ang bawas sa estimate. Sa estimate, inaalis muna ang VAT, saka ang Senior o PWD relief, bago ang kumpirmadong PhilHealth case rate.',
    coverageLabel: 'Maaaring saklawin',
    advisoryLabel: 'Itanong sa social worker',
    layers: [
      [
        'PhilHealth Case Rates',
        'Bawas sa bayarin',
        'Unang tinitingnan sa billing ng ospital',
        'Itanong sa billing desk ang case rate sa bill. Hindi ibinabawas dito ang hindi kumpirmadong preset o Z package.',
        'Kung walang aktibong kontribusyon, itanong sa billing o MSWD kung maaaring masuri ang pasyente para sa Point of Service (POS).',
      ],
      [
        'Diskwento para sa Senior Citizen at PWD',
        '20% diskwento at 12% VAT exemption',
        'Sa estimate, kinukuha ito bago ang kumpirmadong PhilHealth case rate',
        'Sa mga gastusing saklaw ng batas, kabilang ang bayad sa doktor, laboratoryo, diagnostic imaging at gamot sa botika ng ospital.',
        'Ipakita ang OSCA ID o PWD ID sa billing. Kung parehong kwalipikado, isa lang sa dalawang diskwento ang maaaring gamitin.',
      ],
      [
        'Malasakit Center (DOH MAIP)',
        'Tulong sa bayarin sa ospital',
        'Nasa loob ng mga kalahok na pampubliko o DOH na ospital',
        'Maaaring saklawin ang gamot sa botika ng ospital, laboratoryo at bayad sa ward, depende sa pagsusuri at pondong available.',
        'Kumpirmahin sa MSWD kung may Malasakit desk at kung aling gastusin sa loob ng ospital ang maaaring saklawin.',
      ],
      [
        'PCSO MAP, PACe at Senate GL',
        'Maaaring humiling ng Guarantee Letter',
        'Para sa natitirang bayarin matapos ang PhilHealth at Malasakit',
        'Ipasuri sa MSWD ang natitirang bayarin at itanong kung saang ahensya ito maaaring ilapit.',
        'Karaniwang nilalapitan ang PACe (Office of the President) para sa napakalaking natitirang bayarin. Humingi sa MSWD ng Social Case Study Report para sa pagsusuri ng ahensya.',
      ],
      [
        'DSWD AICS at tulong ng LGU',
        'Maaaring cash o Guarantee Letter',
        'Depende sa pangangailangan at pagsusuri',
        'Para sa mga kuwalipikadong gastusin sa gamot sa labas ng ospital, mga diagnostic test, pamasahe o pagpapalibing.',
        'Itanong sa DSWD o LGU kung anong tulong ang maaaring ibigay. Ipaalam sa MSWD kung may Guarantee Letter na mula sa ibang ahensya para sa bayarin sa ospital.',
      ],
    ],
    duplicateTitle: 'Iwasan ang dobleng kahilingan',
    duplicateIntro: 'Ipakita sa MSWD ang mga aprubadong tulong at ang pinakabagong bayarin para makita kung alin ang hindi pa saklaw.',
    comparisons: [
      ['PACe (Office of the President)', 'Malaking natitirang bayarin', 'Itanong sa MSWD kung ang kaso ay maaaring ilapit sa PACe kasama ang Social Case Study Report para sa pagsusuri.'],
      ['Senate Assist', 'Referral para sa bayarin sa ospital', 'Makipag-ugnayan sa MSWD at DSWD para maiwasang humiling ulit para sa mismong gastusing nasaklaw na. Maaari pa ring alamin ang kalagayan ng referral o itanong ang natitirang hindi pa saklaw na bayarin.'],
      ['Direkta sa DSWD AICS', 'Tulong depende sa pagsusuri', 'Itanong kung maaaring makatanggap ng cash o Guarantee Letter para sa kuwalipikadong gastusin sa gamot sa labas, pagsusuri, pamasahe o pagpapalibing.'],
    ],
    reminder: 'Gabay lamang ang pagkakasunod-sunod na ito. Walang garantiyang maaaprubahan ang tulong. Ang MSWD ng ospital at mga ahensya ng gobyerno ang nagkukumpirma ng kwalipikasyon, saklaw at pinal na pag-apruba.',
    actionIntro: 'Gumawa ng planong akma sa inyong ospital at bayarin.',
    triage: 'Simulan ang Gabay sa Tulong',
    print: 'I-print ang Forms',
  },
  cebuano: {
    banner: 'Independiyenteng giya sa TulongPH',
    references: 'Mga basihanan: RA 11463, RA 9994, GAA 2026',
    title: 'Giunsa pagpaminos ang bayranan sa ospital',
    intro: 'Han-ay kini sa pagpangutana sa mga desk, dili sa bawas sa estimate. Sa estimate, kuhaon una ang VAT, dayon ang Senior o PWD relief, sa dili pa ang kumpirmadong PhilHealth case rate.',
    coverageLabel: 'Mahimong masakop',
    advisoryLabel: 'Pangutan-a ang social worker',
    layers: [
      [
        'PhilHealth Case Rates',
        'Bawas sa bayranan',
        'Kasagarang unang susihon sa billing',
        'Pangutan-a ang billing desk sa case rate sa bill. Dili ibawas dinhi ang wala nakumpirma nga preset o Z package.',
        'Kon walay aktibong kontribusyon, pangutan-a ang billing o MSWD kon mahimong susihon ang pasyente alang sa Point of Service (POS).',
      ],
      [
        'Diskuwento sa Senior Citizen ug PWD',
        '20% nga diskuwento ug 12% nga eksemsiyon sa VAT',
        'Sa estimate, kuhaon kini una sa kumpirmadong PhilHealth case rate',
        'Alang sa bayranang sakop sa balaod, sama sa bayad sa doktor, laboratoryo, diagnostic imaging ug tambal sa botika sa ospital.',
        'Ipakita sa billing ang OSCA ID o PWD ID. Kon kuwalipikado sa duha, usa ra sa duha ka diskuwento ang magamit.',
      ],
      [
        'Malasakit Center (DOH MAIP)',
        'Tabang sa bayranan sa ospital',
        'Anaa sulod sa mga miapil nga pampublikong ospital o ospital sa DOH',
        'Mahimong masakop ang tambal sa botika sa ospital, laboratoryo ug bayranan sa ward, depende sa pagsusi ug sa pondong anaa.',
        'Kumpirmaha sa MSWD kon adunay Malasakit desk ug unsang mga bayranan sulod sa ospital ang mahimong masakop.',
      ],
      [
        'PCSO MAP, PACe ug Senate GL',
        'Mahimong mohangyo og Guarantee Letter',
        'Alang sa nahibiling bayranan human sa PhilHealth ug Malasakit',
        'Ipasusi sa MSWD ang nahibiling bayranan ug pangutan-a kon unsang ahensiya ang mahimong duolon.',
        'Kasagarang duolon ang PACe (Office of the President) kon dako kaayo ang nahibiling bayranan. Pangayo og Social Case Study Report sa MSWD para sa pagsusi sa ahensiya.',
      ],
      [
        'DSWD AICS ug tabang sa LGU',
        'Mahimong kuwarta o Guarantee Letter',
        'Depende sa panginahanglan ug pagsusi',
        'Alang sa kuwalipikadong bayranan sa tambal sa gawas sa ospital, mga eksaminasyon, plete o lubong.',
        'Pangutan-a ang DSWD o LGU unsang tabang ang mahimo. Sultihi ang MSWD kon aduna nay Guarantee Letter gikan sa laing ahensiya para sa bayranan sa ospital.',
      ],
    ],
    duplicateTitle: 'Likayi ang doble nga hangyo',
    duplicateIntro: 'Ipakita sa MSWD ang naaprobahang tabang ug ang pinakabag-ong bayranan aron mahibaloan unsay wala pa masakop.',
    comparisons: [
      ['PACe (Office of the President)', 'Dakong nahibiling bayranan', 'Pangutan-a ang MSWD kon mahimong ipasusi sa PACe ang kaso uban sa Social Case Study Report.'],
      ['Senate Assist', 'Pag-refer sa bayranan sa ospital', 'Pakig-koordinar sa MSWD ug DSWD aron malikayan ang paghangyo pag-usab para sa mismong bayranan nga nasakop na. Mahimo gihapon mangutana kon unsa na ang kahimtang sa referral o unsay nahibilin nga wala pa masakop.'],
      ['Direkta sa DSWD AICS', 'Tabang depende sa pagsusi', 'Pangutan-a kon mahimong makadawat og kuwarta o Guarantee Letter para sa kuwalipikadong tambal sa gawas, eksaminasyon, plete o lubong.'],
    ],
    reminder: 'Giya lamang kining han-ay. Walay garantiya nga maaprobahan ang tabang. Ang MSWD sa ospital ug ang mga ahensiya sa gobyerno ang mokumpirma sa kwalipikasyon, sa masakop ug sa kataposang pag-aprobar.',
    actionIntro: 'Paghimo og plano alang sa inyong ospital ug bayranan.',
    triage: 'Sugdi ang Giya sa Tabang',
    print: 'I-imprinta ang mga Porma',
  },
  hil: {
    banner: 'Independiyente nga giya sang TulongPH',
    references: 'Mga basihan: RA 11463, RA 9994, GAA 2026',
    title: 'Paano mapanubo ang balayran sa ospital',
    intro: 'Amo ini ang han-ay sang pagpamangkot sa mga desk, indi ang bawas sa estimate. Sa estimate, kuhaon anay ang VAT, dayon ang Senior ukon PWD relief, antes ang kumpirmado nga PhilHealth case rate.',
    coverageLabel: 'Mahimo masakop',
    advisoryLabel: 'Pamangkuta ang social worker',
    layers: [
      [
        'PhilHealth Case Rates',
        'Buhin sa balayran',
        'Masami nga una ginatan-aw sang billing',
        'Pamangkuta ang billing desk sang case rate sa bill. Indi ibuhin diri ang wala nakumpirma nga preset o Z package.',
        'Kon wala sang aktibo nga kontribusyon, pamangkuta ang billing ukon MSWD kon mahimo mausisa ang pasyente para sa Point of Service (POS).',
      ],
      [
        'Diskuwento para sa Senior Citizen kag PWD',
        '20% nga diskuwento kag 12% nga eksemsiyon sa VAT',
        'Sa estimate, kuhaon ini antes ang kumpirmado nga PhilHealth case rate',
        'Para sa mga balayran nga sakop sang layi, pareho sang bayad sa doktor, laboratoryo, diagnostic imaging kag bulong sa botika sang ospital.',
        'Ipakita sa billing ang OSCA ID ukon PWD ID. Kon kwalipikado sa duha, isa lang sa duha ka diskuwento ang magamit.',
      ],
      [
        'Malasakit Center (DOH MAIP)',
        'Bulig sa balayran sa ospital',
        'Araa sa sulod sang mga nagaupod nga pampubliko ukon DOH nga ospital',
        'Mahimo masakop ang bulong sa botika sang ospital, laboratoryo kag balayran sa ward, depende sa pag-usisa kag sa pondo nga ara.',
        'Kumpirmaha sa MSWD kon may Malasakit desk kag kon ano nga mga balayran sa sulod sang ospital ang mahimo masakop.',
      ],
      [
        'PCSO MAP, PACe kag Senate GL',
        'Mahimo makapangayo sang Guarantee Letter',
        'Para sa nabilin nga balayran pagkatapos sang PhilHealth kag Malasakit',
        'Ipausisa sa MSWD ang nabilin nga balayran kag pamangkuta kon ano nga ahensya ang mahimo palapitan.',
        'Masami nga ginapalapitan ang PACe (Office of the President) kon daku gid ang nabilin nga balayran. Mangayo sang Social Case Study Report sa MSWD para sa pag-usisa sang ahensya.',
      ],
      [
        'DSWD AICS kag bulig sang LGU',
        'Mahimo kuwarta ukon Guarantee Letter',
        'Depende sa kinahanglanon kag pag-usisa',
        'Para sa kwalipikado nga balayran sa bulong sa guwa sang ospital, mga eksaminasyon, plete ukon lubong.',
        'Pamangkuta ang DSWD ukon LGU kon ano nga bulig ang mahimo mahatag. Ipahibalo sa MSWD kon may Guarantee Letter na halin sa iban nga ahensya para sa balayran sa ospital.',
      ],
    ],
    duplicateTitle: 'Likawi ang pagdoble sang pangabay',
    duplicateIntro: 'Ipakita sa MSWD ang naaprobahan nga bulig kag ang pinakabag-o nga balayran agod mahibaluan kon ano ang wala pa masakop.',
    comparisons: [
      ['PACe (Office of the President)', 'Daku nga nabilin nga balayran', 'Pamangkuta ang MSWD kon mahimo ipausisa ang kaso sa PACe kaupod ang Social Case Study Report.'],
      ['Senate Assist', 'Referral para sa balayran sa ospital', 'Magpakig-angot sa MSWD kag DSWD agod malikawan ang pagpangayo liwat para sa amo gid nga balayran nga nasakop na. Mahimo gihapon mamangkot kon ano na ang kahimtangan sang referral ukon kon may nabilin nga balayran nga wala pa masakop.'],
      ['Direkta sa DSWD AICS', 'Bulig depende sa pag-usisa', 'Pamangkuta kon mahimo makabaton sang kuwarta ukon Guarantee Letter para sa kwalipikado nga bulong sa guwa, mga eksaminasyon, plete ukon lubong.'],
    ],
    reminder: 'Giya lamang ini nga pagsunod-sunod. Wala sing garantiya nga maaprobahan ang bulig. Ang MSWD sang ospital kag ang mga ahensya sang gobyerno ang nagakumpirma sang kwalipikasyon, sakop kag katapusan nga pag-aprobar.',
    actionIntro: 'Maghimo sang plano nga nagaangay sa inyo ospital kag balayran.',
    triage: 'Sugdi ang Giya sa Bulig',
    print: 'I-imprinta ang mga Porma',
  },
  war: {
    banner: 'Independyente nga giya han TulongPH',
    references: 'Mga basihan: RA 11463, RA 9994, GAA 2026',
    title: 'Paonan-o maibanan an baraydan ha ospital',
    intro: 'Ini an han-ay han pagpakiana ha mga desk, diri an bawas ha estimate. Ha estimate, kuhaon anay an VAT, sunod an Senior o PWD relief, antes an nakumpirma nga PhilHealth case rate.',
    coverageLabel: 'Puydi masakop',
    advisoryLabel: 'Pakianhi an social worker',
    layers: [
      [
        'PhilHealth Case Rates',
        'Ibabawas ha baraydan',
        'Kasagaran nga siyahan ginkikita han billing',
        'Pakiana ha billing desk an case rate ha bill. Diri ibabawas dinhi an diri pa nakumpirma nga preset o Z package.',
        'Kon waray aktibo nga kontribusyon, pakianhi an billing o MSWD kon puydi masusi an pasyente para ha Point of Service (POS).',
      ],
      [
        'Diskwento para ha Senior Citizen ngan PWD',
        '20% nga diskwento ngan 12% nga eksemsyon ha VAT',
        'Ha estimate, kuhaon ini antes han nakumpirma nga PhilHealth case rate',
        'Para ha baraydan nga sakop han balaud, sugad han bayad ha doktor, laboratoryo, diagnostic imaging ngan bulong ha botika han ospital.',
        'Ipakita ha billing an OSCA ID o PWD ID. Kon kwalipikado ha duha, usa la nga diskwento an puydi gamiton.',
      ],
      [
        'Malasakit Center (DOH MAIP)',
        'Bulig ha baraydan ha ospital',
        'Aada ha sulod han naapi nga pampubliko o DOH nga ospital',
        'Puydi masakop an bulong ha botika han ospital, laboratoryo ngan baraydan ha ward, depende ha pagsusi ngan pondo nga aada.',
        'Pakianhi an MSWD kon may Malasakit desk ngan kon ano nga mga baraydan ha sulod han ospital an puydi masakop.',
      ],
      [
        'PCSO MAP, PACe ngan Senate GL',
        'Puydi mangaro hin Guarantee Letter',
        'Para ha nahibilin nga baraydan katapos han PhilHealth ngan Malasakit',
        'Ipasusi ha MSWD an nahibilin nga baraydan ngan pakianhi kon hain nga ahensya an puydi dangpan.',
        'Kasagaran nga gindadangpan an PACe (Office of the President) kon dako hinduro an nahibilin nga baraydan. Pangaro ha MSWD hin Social Case Study Report para masusi han ahensya.',
      ],
      [
        'DSWD AICS ngan bulig han LGU',
        'Puydi kwarta o Guarantee Letter',
        'Depende ha panginahanglan ngan pagsusi',
        'Para ha kwalipikado nga baraydan ha bulong ha gawas han ospital, mga eksaminasyon, pamasahe o paglubong.',
        'Pakianhi an DSWD o LGU kon ano nga bulig an puydi maihatag. Sumati an MSWD kon may Guarantee Letter na tikang ha iba nga ahensya para ha baraydan ha ospital.',
      ],
    ],
    duplicateTitle: 'Likayi an pagdoble han hangyo',
    duplicateIntro: 'Ipakita ha MSWD an mga gin-aprobahan nga bulig ngan an pinakabag-o nga baraydan basi mahibaroan kon ano an waray pa masakop.',
    comparisons: [
      ['PACe (Office of the President)', 'Dako nga nahibilin nga baraydan', 'Pakianhi an MSWD kon puydi ipasusi ha PACe an kaso upod an Social Case Study Report.'],
      ['Senate Assist', 'Pagrefer para ha baraydan ha ospital', 'Pakig-istorya ha MSWD ngan DSWD basi diri maghangyo utro para ha amo gihapon nga baraydan nga nasakop na. Puydi la gihapon magpakiana kon ano na an kahimtang han referral o kon may nahibilin nga baraydan nga waray pa masakop.'],
      ['Direkta ha DSWD AICS', 'Bulig depende ha pagsusi', 'Pakianhi kon puydi makakarawat hin kwarta o Guarantee Letter para ha kwalipikado nga bulong ha gawas, mga eksaminasyon, pamasahe o paglubong.'],
    ],
    reminder: 'Giya la ini nga pagkasunod-sunod. Waray garantiya nga maaprubahan an bulig. An MSWD han ospital ngan mga ahensya han gobyerno an nagkukumpirma kon hin-o an kwalipikado, ano an sakop ngan kon maaprubahan an hangyo.',
    actionIntro: 'Paghimo hin plano nga angay ha iyo ospital ngan baraydan.',
    triage: 'Tikangi an Giya ha Bulig',
    print: 'I-print an mga Porma',
  },
  ilocano: {
    banner: 'Nawaya a giya ti TulongPH',
    references: 'Dagiti pagibasaran: RA 11463, RA 9994, GAA 2026',
    title: 'Kasano a mapabassit ti bayadan iti ospital',
    intro: 'Daytoy ti panagsasaruno ti panagsaludsod kadagiti desk, saan a ti maikkat iti estimate. Iti estimate, maikkat nga umuna ti VAT, kalpasanna ti Senior wenno PWD relief, sakbay ti napasingkedan a PhilHealth case rate.',
    coverageLabel: 'Mabalin a masakupan',
    advisoryLabel: 'Saludsodem iti social worker',
    layers: [
      [
        'PhilHealth Case Rates',
        'Maikkat iti bayadan',
        'Gagangay a kitaen nga umuna ti billing',
        'Saludsodem ti billing desk ti case rate iti bill. Saan a maikkat ditoy ti saan a napasingkedan a preset wenno Z package.',
        'No awan ti aktibo a kontribusion, saludsodem iti billing wenno MSWD no mabalin a masukimat ti pasiente para iti Point of Service (POS).',
      ],
      [
        'Diskuento para iti Senior Citizen ken PWD',
        '20% a diskuento ken 12% nga eksemsion iti VAT',
        'Iti estimate, makuenta daytoy sakbay ti nakumpirma a PhilHealth case rate',
        'Para kadagiti bayadan a sakupen ti linteg, kas iti bayad iti doktor, laboratorio, diagnostic imaging ken agas iti botika ti ospital.',
        'Ipakitam iti billing ti OSCA ID wenno PWD ID. No kualipikado iti dua, maysa laeng a diskuento ti mabalin nga usaren.',
      ],
      [
        'Malasakit Center (DOH MAIP)',
        'Tulong iti bayadan iti ospital',
        'Adda iti uneg dagiti makipaset a publiko wenno DOH nga ospital',
        'Mabalin a masakupan dagiti agas iti botika ti ospital, laboratorio ken bayadan iti ward, depende iti panagsukimat ken iti magun-od a pondo.',
        'Pasingkedam iti MSWD no adda Malasakit desk ken no ania dagiti bayadan iti uneg ti ospital a mabalin a masakupan.',
      ],
      [
        'PCSO MAP, PACe ken Senate GL',
        'Mabalin agkiddaw iti Guarantee Letter',
        'Para iti nabati a bayadan kalpasan ti PhilHealth ken Malasakit',
        'Ipasukimat iti MSWD ti nabati a bayadan ken saludsodem no ania nga ahensia ti mabalin a pagdawatan.',
        'Gagangay a pagdawatan ti PACe (Office of the President) no dakkel unay ti nabati a bayadan. Agkiddaw iti MSWD iti Social Case Study Report para iti panagsukimat ti ahensia.',
      ],
      [
        'DSWD AICS ken tulong ti LGU',
        'Mabalin a kuarta wenno Guarantee Letter',
        'Depende iti kasapulan ken panagsukimat',
        'Para kadagiti maikari a bayadan iti agas iti ruar ti ospital, eksaminasion, pamasahe wenno ponpon.',
        'Saludsodem iti DSWD wenno LGU no ania a tulong ti mabalin nga ipaay. Ibagam iti MSWD no addan Guarantee Letter manipud iti sabali nga ahensia para iti bayadan iti ospital.',
      ],
    ],
    duplicateTitle: 'Liklikan ti maulit a kiddaw',
    duplicateIntro: 'Ipakitam iti MSWD dagiti naipalubos a tulong ken kabaruan a bayadan tapno maammoan ti saan pay a nasakupan.',
    comparisons: [
      ['PACe (Office of the President)', 'Dakkel a nabati a bayadan', 'Saludsodem iti MSWD no mabalin nga ipasukimat ti kaso iti PACe agraman ti Social Case Study Report.'],
      ['Senate Assist', 'Referral para iti bayadan iti ospital', 'Makikoordinarka iti MSWD ken DSWD tapno maliklikan ti agkiddaw manen para iti isu met laeng a bayadan a nasakupanen. Mabalin pay a damagem ti kasasaad ti referral wenno no adda nabati a bayadan a saan pay a nasakupan.'],
      ['Direkta iti DSWD AICS', 'Tulong depende iti panagsukimat', 'Saludsodem no mabalin nga umawat iti kuarta wenno Guarantee Letter para kadagiti maikari nga agas iti ruar, eksaminasion, pamasahe wenno ponpon.'],
    ],
    reminder: 'Giya laeng daytoy a panagsasaruno. Awan ti garantiya a maipalubos ti tulong. Ti MSWD ti ospital ken dagiti ahensia ti gobyerno ti mangpasingked iti kualipikasion, sakup ken maudi a pammalubos.',
    actionIntro: 'Agaramid iti plano a maitutop iti ospitalyo ken bayadanyo.',
    triage: 'Rugian ti Giya iti Tulong',
    print: 'Iprenta dagiti Porma',
  },
  en: {
    banner: 'Independent TulongPH guide',
    references: 'References: RA 11463, RA 9994, GAA 2026',
    title: 'How hospital bills can be reduced',
    intro: 'This is the order of asking desks, not the estimate deduction order. The estimate removes VAT, then applies Senior or PWD relief, then a confirmed PhilHealth case rate.',
    coverageLabel: 'What it may cover',
    advisoryLabel: 'Ask the social worker',
    layers: [
      [
        'PhilHealth Case Rates',
        'Hospital bill deduction',
        'Usually the first benefit billing checks',
        'Ask the hospital billing desk for the case rate on the bill. This app does not deduct an unverified preset or a Z package.',
        'Without active contributions, ask hospital billing or MSWD whether the patient can be assessed for Point of Service (POS).',
      ],
      [
        'Senior Citizen and PWD discounts',
        '20% discount and 12% VAT exemption',
        'In this estimate, calculated before a confirmed PhilHealth case rate',
        'Applies to eligible charges such as doctor fees, lab tests, diagnostic imaging and hospital pharmacy medicines.',
        'Show the OSCA ID or PWD ID to billing. Patients who qualify for both may use one of the discounts.',
      ],
      [
        'Malasakit Center (DOH MAIP)',
        'Help with in-hospital charges',
        'Located inside participating public or DOH hospitals',
        'Help may cover in-house pharmacy medicines, lab tests and ward charges, subject to assessment and available funds.',
        'Confirm desk availability and eligible in-hospital charges with MSWD.',
      ],
      [
        'PCSO MAP, PACe and Senate GL',
        'Possible Guarantee Letter',
        'For hospital balances remaining after PhilHealth and Malasakit',
        'Ask MSWD to review the remaining balance and advise which agency may be able to help.',
        'PACe (Office of the President) is typically approached for very large remaining balances. Ask MSWD for a Social Case Study Report for agency evaluation.',
      ],
      [
        'DSWD AICS and LGU assistance',
        'Possible cash or Guarantee Letter',
        'Depends on need and assessment',
        'May help with eligible expenses for medicines outside the hospital, diagnostic tests, transport or burial.',
        'Ask DSWD or your LGU what help is available. Tell MSWD about any hospital Guarantee Letters from other agencies.',
      ],
    ],
    duplicateTitle: 'Avoid duplicate requests',
    duplicateIntro: 'Show MSWD your approved assistance and latest bill so they can check which charges remain uncovered.',
    comparisons: [
      ['PACe (Office of the President)', 'Large remaining balance', 'Ask MSWD whether your case can be referred to PACe with a Social Case Study Report for assessment.'],
      ['Senate Assist', 'Referral for a hospital bill', 'Coordinate with MSWD and DSWD to avoid a duplicate request for the same charge already covered. You can still check the referral status or ask about any remaining uncovered balance.'],
      ['Direct DSWD AICS request', 'Help subject to assessment', 'Ask about cash or Guarantee Letter assistance for eligible outside medicines, diagnostic tests, transport or burial needs.'],
    ],
    reminder: 'This sequence is guidance only. Assistance is never guaranteed. The hospital MSWD and government agencies confirm eligibility, coverage and final approval.',
    actionIntro: 'Build a roadmap for your hospital and bill.',
    triage: 'Start Triage Roadmap',
    print: 'Print Forms',
  },
};

const layerStyles = [
  { statute: 'RA 11223', badge: 'bg-blue-50 text-blue-900 border-blue-200' },
  { statute: 'RA 9994 · RA 10754', badge: 'bg-slate-100 text-slate-800 border-slate-300' },
  { statute: 'RA 11463', badge: 'bg-blue-50 text-blue-900 border-blue-200' },
  { badge: 'bg-slate-100 text-slate-800 border-slate-300' },
  { badge: 'bg-emerald-50 text-emerald-950 border-emerald-200' },
];

const comparisonBadgeStyles = [
  'text-blue-900 bg-blue-50 border-blue-200',
  'text-slate-800 bg-slate-100 border-slate-300',
  'text-emerald-950 bg-emerald-50 border-emerald-200',
];

export const StackingInfographic: React.FC<StackingInfographicProps> = ({
  language,
  onSelectTab,
}) => {
  const text = copy[language];

  return (
    <div className="space-y-6 text-slate-900 font-sans">
      {/* Header Civic Banner */}
      <div className="bg-white rounded-2xl border border-[#E2DFD6] p-6 sm:p-8 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-blue-50 text-blue-900 border border-blue-200/80 shadow-2xs">
            <Layers className="w-3.5 h-3.5 text-blue-900" />
            <span>{text.banner}</span>
          </span>
          <span className="text-xs font-semibold text-slate-600 bg-stone-100 px-2.5 py-1 rounded-lg border border-[#E2DFD6]">
            {text.references}
          </span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
          {text.title}
        </h2>
        <p className="text-xs sm:text-sm text-slate-700 mt-2 max-w-3xl leading-relaxed">
          {text.intro}
        </p>
      </div>

      {/* The 5-Layer Connected Civic Timeline Ladder */}
      <div className="relative pl-0 sm:pl-3 space-y-4 before:hidden sm:before:block before:absolute before:left-7.5 before:top-8 before:bottom-8 before:w-0.5 before:bg-[#E2DFD6]">
        {text.layers.map(([title, badge, subtitle, coverage, advisory], index) => {
          const step = String(index + 1).padStart(2, '0');
          const style = layerStyles[index];
          return (
            <div key={title} className="relative flex flex-col sm:flex-row items-start gap-4">
              {/* Step Sequence Badge (Desktop: Timeline Node; Mobile: Header Tag) */}
              <div className="hidden sm:flex w-9 h-9 rounded-xl bg-white border-2 border-blue-900 text-blue-900 font-mono font-bold text-xs items-center justify-center shrink-0 shadow-2xs z-10">
                {step}
              </div>

              {/* Card Container */}
              <div className="bg-white rounded-2xl border border-[#E2DFD6] p-5 sm:p-6 shadow-xs hover:border-slate-300 transition-colors flex-1 w-full min-w-0 space-y-4">
                {/* Header Information Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-[#E2DFD6]">
                  <div className="flex items-center gap-3">
                    <div className="sm:hidden w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                      {step}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                          {index + 1}. {title}
                        </h3>
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${style.badge}`}>
                          {badge}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">{subtitle}</p>
                    </div>
                  </div>

                  {style.statute && (
                    <span className="text-xs font-medium text-slate-500 shrink-0">{style.statute}</span>
                  )}
                </div>

                {/* 2-Column Content Layout: Coverage vs Social Worker Advisory */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Left Column: What It Covers */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                      {text.coverageLabel}
                    </span>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {coverage}
                    </p>
                  </div>

                  {/* Right Column: Social Worker Advisory */}
                  <div className="bg-[#FAF9F5] border border-[#E2DFD6] rounded-xl p-3.5 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-900">
                      <ShieldCheck className="w-4 h-4 text-blue-900 shrink-0" />
                      <span>{text.advisoryLabel}</span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {advisory}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Critical Civic Advisory: Anti-Double Dipping & Jurisdictional Split */}
      <div className="bg-amber-50/80 border border-amber-200/90 rounded-2xl p-5 sm:p-7 shadow-xs space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4 text-amber-900" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-amber-950">
              {text.duplicateTitle}
            </h3>
            <p className="text-xs text-amber-900/90 leading-relaxed">
              {text.duplicateIntro}
            </p>
          </div>
        </div>

        {/* 3-Column Comparative Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {text.comparisons.map(([title, badge, description], index) => (
            <div key={title} className="bg-white p-4 min-w-0 rounded-xl border border-amber-200/70 shadow-2xs space-y-1.5">
              <span className="font-bold text-xs text-slate-900 block">{index + 1}. {title}</span>
              <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded border ${comparisonBadgeStyles[index]}`}>
                {badge}
              </span>
              <p className="text-xs text-slate-600 leading-relaxed">{description}</p>
            </div>
          ))}
        </div>
      </div>

      <p className="rounded-xl border border-[#E2DFD6] bg-[#FAF9F5] p-4 text-sm leading-relaxed text-slate-700">
        {text.reminder}
      </p>

      {/* Action Footer Call to Start Triage or Print */}
      {onSelectTab && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5 bg-white rounded-2xl border border-[#E2DFD6] shadow-xs">
          <div className="flex items-center gap-3">
            <Info className="w-5 h-5 text-blue-900 shrink-0" />
            <p className="text-xs sm:text-sm text-slate-700 font-medium">
              {text.actionIntro}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto shrink-0">
            <button
              onClick={() => onSelectTab('triage')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer w-full sm:w-auto text-center inline-flex items-center justify-center gap-1.5 focus-ring"
            >
              <span>{text.triage}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onSelectTab('print_forms')}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#E2DFD6] hover:bg-stone-50 text-slate-800 font-bold text-xs shadow-2xs transition-colors cursor-pointer w-full sm:w-auto text-center focus-ring"
            >
              {text.print}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
