'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Download,
  FileDown,
  Languages,
  QrCode,
  Share2,
  ShieldCheck,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import { CivicPageShell } from '@/components/shared/CivicPageShell';
import { subscribeToInstallPrompt, takeInstallPrompt } from '@/components/shared/ServiceWorkerRegistration';
import type { BeforeInstallPromptEvent } from '@/components/shared/ServiceWorkerRegistration';
import { getHtmlLang, getNextLanguage, isLanguage, supportedLanguages } from '@/lib/i18n';
import type { Language } from '@/lib/i18n';
import { encodeQrVersion3M } from '@/lib/qrCode';
// The poster PDF builder statically imports jsPDF (~133 KB gzip); load it only when the poster is downloaded.
const QR_POSTER_URL = 'https://tulongph.vercel.app';
import { isWipeFailedFrozen, isWipingInProgress } from '@/lib/storage';

const INSTALL_URL = QR_POSTER_URL;

const posterUiCopy: Record<Language, {
  title: string;
  body: string;
  svgAriaLabel: string;
  downloadLabel: string;
  wipeError: string;
  genericError: string;
  footerNote: string;
}> = {
  taglish: {
    title: 'I-download ang A4 QR Poster (Para sa Barangay, Ospital, o Pisonet)',
    body: 'Isang pahinang low-ink black-and-white A4 PDF poster na puwedeng i-print offline at idikit sa pisonet, barangay hall, SK desk, o malapit sa hospital billing window.',
    svgAriaLabel: `QR code papunta sa ${QR_POSTER_URL}`,
    downloadLabel: 'I-download ang A4 QR Poster (PDF)',
    wipeError: 'Nakahinto ang pag-download habang may nagaganap o hindi kumpletong privacy wipe.',
    genericError: 'Hindi nabuo ang A4 QR Poster PDF. Subukan muli.',
    footerNote: 'Libre. Walang Login. Gumagana Offline. Walang Fixer.',
  },
  cebuano: {
    title: 'I-download ang A4 QR Poster (Para sa Barangay, Ospital, o Pisonet)',
    body: 'Usa ka panid nga itom ug puti nga A4 PDF poster nga tipid sa tinta. Mahimong i-print bisan walay internet ug ipapilit sa pisonet, barangay hall, SK desk o duol sa billing sa ospital.',
    svgAriaLabel: `QR code padulong sa ${QR_POSTER_URL}`,
    downloadLabel: 'I-download ang A4 QR Poster (PDF)',
    wipeError: 'Gipahunong ang pag-download samtang nagpadayon o wala pa mahuman ang pagpapha sa datos.',
    genericError: 'Wala mahimo ang A4 QR Poster PDF. Sulayi pag-usab.',
    footerNote: 'Libre. Walay login. Magamit bisan walay internet. Walay fixer.',
  },
  hil: {
    title: 'I-download ang A4 nga QR Poster (Para sa Barangay, Ospital ukon Pisonet)',
    body: 'Isa ka pahina nga A4 PDF poster nga itom kag puti kag tipid sa tinta. Mahimo ini i-print bisan wala sing internet kag ipapilit sa pisonet, barangay hall, SK desk ukon malapit sa billing sang ospital.',
    svgAriaLabel: `QR code pakadto sa ${QR_POSTER_URL}`,
    downloadLabel: 'I-download ang A4 nga QR Poster (PDF)',
    wipeError: 'Ginapundo ang pag-download samtang nagapadayon ukon wala pa matapos ang pagpanas sang datos.',
    genericError: 'Wala nahimo ang A4 nga QR Poster PDF. Tilawi liwat.',
    footerNote: 'Libre. Wala sing login. Magamit bisan wala sing internet. Wala sing fixer.',
  },
  war: {
    title: 'I-download an A4 nga Paskil nga May QR Code (Para ha Barangay, Ospital o Pisonet)',
    body: 'Usa ka pahina nga A4 PDF nga itom ngan busag ngan gutiay la an tinta nga nagagamit. Mahimo i-print bisan waray internet ngan idukot ha pisonet, barangay hall, opisina han SK, o hirani ha billing han ospital.',
    svgAriaLabel: `QR code pakadto ha ${QR_POSTER_URL}`,
    downloadLabel: 'I-download an A4 nga Paskil nga May QR Code (PDF)',
    wipeError: 'Ginpaundang an pag-download samtang ginbubura pa an datos o kon waray matapos an pagbura.',
    genericError: 'Waray mahimo an PDF han A4 nga paskil. Sulayi utro.',
    footerNote: 'Libre. Waray kinahanglan nga account. Magagamit bisan waray internet. Waray fixer.',
  },
  ilocano: {
    title: 'I-download ti A4 QR Poster (Para iti Barangay, Ospital, wenno Pisonet)',
    body: 'Maysa a panid a low-ink black-and-white A4 PDF poster a mabalin nga i-print offline ken ipigket iti pisonet, barangay hall, SK desk, wenno asideg iti hospital billing window.',
    svgAriaLabel: `QR code a mapan iti ${QR_POSTER_URL}`,
    downloadLabel: 'I-download ti A4 QR Poster (PDF)',
    wipeError: 'Naisardeng ti panag-download bayat nga adda agdama wenno saan a nalpas a privacy wipe.',
    genericError: 'Saan a nabukel ti A4 QR Poster PDF. Padasem manen.',
    footerNote: 'Libre. Awan Login. Agandar Offline. Awan Fixer.',
  },
  en: {
    title: 'Download Printable A4 QR Poster (Barangay, Hospital, or Pisonet)',
    body: 'Single-page, low-ink monochrome A4 PDF poster generated completely offline for posting at pisonets, barangay halls, SK desks, and public hospital corridors.',
    svgAriaLabel: `QR code linking to ${QR_POSTER_URL}`,
    downloadLabel: 'Download A4 QR Poster (PDF)',
    wipeError: 'Poster download is disabled while a privacy wipe is active or incomplete.',
    genericError: 'Could not generate the A4 QR Poster PDF. Please try again.',
    footerNote: 'Free. No Login. Works Offline. No Fixers.',
  },
};

type InstallPlatform = 'all' | 'android' | 'ios';

const copy: Record<Language, {
  returnLabel: string;
  title: string;
  intro: string;
  benefitsTitle: string;
  benefits: { title: string; body: string }[];
  installed: string;
  installNow: string;
  installAccepted: string;
  installDismissed: string;
  browserWarningTitle: string;
  browserWarningBody: string;
  browserTip: string;
  platformSelector: string;
  allPlatforms: string;
  androidTab: string;
  iosTab: string;
  androidTitle: string;
  androidDescription: string;
  androidOpenPrefix: string;
  androidOpenSuffix: string;
  androidSteps: string[];
  iosTitle: string;
  iosDescription: string;
  iosSafariNotice: string;
  iosOpenPrefix: string;
  iosOpenSuffix: string;
  iosSteps: string[];
  publicComputerTitle: string;
  publicComputerBody: string;
  privacyLink: string;
  footerHome: string;
}> = {
  taglish: {
    returnLabel: '← Bumalik sa Gabay sa Tulong',
    title: 'I-install ang TulongPH sa telepono',
    intro: 'Ilagay ang TulongPH sa Home Screen para mabilis buksan ang gabay kahit mahina ang signal sa ospital.',
    benefitsTitle: 'Bakit i-install ang TulongPH?',
    benefits: [
      { title: 'Gabay kahit mahina ang signal', body: 'Buksan ang calculator, checklist, at direktoryo kapag mahina o walang signal pagkatapos ma-load ang app.' },
      { title: 'Walang app store o account', body: 'Hindi kailangang mag-download sa Google Play o App Store, gumawa ng account, o mag-login.' },
      { title: 'Nasa device mo ang mga tala', body: 'Nananatili sa iyong device ang mga inilagay mong impormasyon at dokumento.' },
    ],
    installed: 'Naka-install na ang TulongPH sa device na ito.',
    installNow: 'I-install Ngayon',
    installAccepted: 'Sinimulan ang pag-install ng TulongPH.',
    installDismissed: 'Hindi natuloy ang pag-install. Sundin ang mga hakbang sa ibaba anumang oras.',
    browserWarningTitle: 'Nasa Facebook, Messenger, o Instagram browser ka?',
    browserWarningBody: 'Buksan muna ang menu (⋮ o ⋯), piliin ang “Open in browser,” “Open in Chrome,” o “Open in Safari,” at sundan ang gabay doon.',
    browserTip: 'Kung hindi lumabas ang install option, buksan ang pahinang ito sa Chrome o Safari.',
    platformSelector: 'Piliin ang gabay para sa iyong device',
    allPlatforms: 'Lahat ng gabay',
    androidTab: 'Android',
    iosTab: 'iPhone / iPad',
    androidTitle: 'Android · Google Chrome',
    androidDescription: 'Sundin ang mga hakbang sa Chrome sa iyong Android phone o tablet.',
    androidOpenPrefix: 'Buksan ang ',
    androidOpenSuffix: ' sa Google Chrome.',
    androidSteps: [
      'Pindutin ang ⋮ menu sa tabi ng address bar.',
      'Piliin ang “Install app” o “Add to Home screen.”',
      'Pindutin ang “Install” para idagdag ang TulongPH sa Home Screen.',
    ],
    iosTitle: 'iPhone / iPad · Apple Safari',
    iosDescription: 'Gamitin ang Safari para idagdag ang TulongPH sa Home Screen.',
    iosSafariNotice: 'Kailangan ang Apple Safari. Buksan muna sa Safari kung galing ka sa Facebook, Messenger, Instagram, o ibang browser.',
    iosOpenPrefix: 'Buksan ang ',
    iosOpenSuffix: ' gamit ang Apple Safari.',
    iosSteps: [
      'Pindutin ang Share button (kahon na may arrow pataas, ⎋).',
      'Mag-scroll sa menu at pindutin ang “Add to Home Screen” (＋).',
      'Pindutin ang “Add” sa kanang itaas. Lalabas ang TulongPH sa Home Screen.',
    ],
    publicComputerTitle: 'Gumagamit ng pisonet o public computer?',
    publicComputerBody: 'Huwag i-install ang TulongPH sa shared terminal. Burahin ang profile at mga dokumento bago umalis.',
    privacyLink: 'Basahin ang Data Privacy Charter',
    footerHome: 'Gabay sa Tulong',
  },
  cebuano: {
    returnLabel: '← Balik sa Giya sa Tabang',
    title: 'I-install ang TulongPH sa imong telepono',
    intro: 'Idugang ang TulongPH sa Home Screen aron dali kining maablihan bisan huyang ang signal sa ospital.',
    benefitsTitle: 'Nganong i-install ang TulongPH?',
    benefits: [
      { title: 'Giya bisan huyang ang signal', body: 'Ablihi ang calculator, checklist, ug direktoryo bisan huyang o walay signal human ma-load ang app.' },
      { title: 'Walay app store o account', body: 'Dili kinahanglan mag-download sa Google Play o App Store, maghimo og account, o mo-login.' },
      { title: 'Sa imong aparato ra ang mga rekord', body: 'Magpabilin sa imong aparato ang imong gisulod nga impormasyon ug mga dokumento.' },
    ],
    installed: 'Na-install na ang TulongPH niining aparato.',
    installNow: 'I-install Karon',
    installAccepted: 'Gisugdan ang pag-install sa TulongPH.',
    installDismissed: 'Wala madayon ang pag-install. Sunda ang mga lakang sa ubos bisan kanus-a.',
    browserWarningTitle: 'Naa ka sa Facebook, Messenger, o Instagram browser?',
    browserWarningBody: 'Ablihi una ang menu (⋮ o ⋯), pilia ang “Open in browser,” “Open in Chrome,” o “Open in Safari,” ug sunda ang giya didto.',
    browserTip: 'Kon dili makita ang kapilian sa pag-install, ablihi kini nga panid sa Chrome o Safari.',
    platformSelector: 'Pilia ang giya para sa imong aparato',
    allPlatforms: 'Tanang giya',
    androidTab: 'Android',
    iosTab: 'iPhone / iPad',
    androidTitle: 'Android · Google Chrome',
    androidDescription: 'Sunda ang mga lakang sa Chrome sa imong Android phone o tablet.',
    androidOpenPrefix: 'Ablihi ang ',
    androidOpenSuffix: ' sa Google Chrome.',
    androidSteps: [
      'Pilia ang ⋮ menu tapad sa address bar.',
      'Pilia ang “Install app” o “Add to Home screen.”',
      'Pilia ang “Install” aron idugang ang TulongPH sa Home Screen.',
    ],
    iosTitle: 'iPhone / iPad · Apple Safari',
    iosDescription: 'Gamita ang Safari aron idugang ang TulongPH sa Home Screen.',
    iosSafariNotice: 'Kinahanglan ang Apple Safari. Ablihi una sa Safari kon gikan ka sa Facebook, Messenger, Instagram, o laing browser.',
    iosOpenPrefix: 'Ablihi ang ',
    iosOpenSuffix: ' gamit ang Apple Safari.',
    iosSteps: [
      'Pilia ang Share button (kahon nga naay pana pataas, ⎋).',
      'I-scroll ang menu ug pilia ang “Add to Home Screen” (＋).',
      'Pilia ang “Add” sa taas nga tuo. Makita na ang TulongPH sa Home Screen.',
    ],
    publicComputerTitle: 'Naggamit ka og pisonet o pampublikong computer?',
    publicComputerBody: 'Ayaw i-install ang TulongPH sa computer nga gigamit sa uban. Papasa ang profile ug mga dokumento sa dili pa mobiya.',
    privacyLink: 'Basaha ang Patakaran sa Pribasiya sa Datos',
    footerHome: 'Giya sa Tabang',
  },
  hil: {
    returnLabel: '← Balik sa Giya sa Bulig',
    title: 'I-install ang TulongPH sa imo telepono',
    intro: 'Idugang ang TulongPH sa Home Screen para mabuksan dayon ang giya bisan mahina ang signal sa ospital.',
    benefitsTitle: 'Ngaa i-install ang TulongPH?',
    benefits: [
      { title: 'Giya bisan mahina ang signal', body: 'Kon nabuksan na ang app, magamit ang calculator, checklist kag direktoryo bisan mahina ukon wala sing signal.' },
      { title: 'Wala sing kinahanglan nga app store ukon account', body: 'Indi kinahanglan mag-download sa Google Play ukon App Store, maghimo sang account ukon mag-login.' },
      { title: 'Sa imo aparato lang ang mga rekord', body: 'Sa imo aparato lang nagapabilin ang impormasyon kag mga dokumento nga ginsulod mo.' },
    ],
    installed: 'Naka-install na ang TulongPH sa sini nga aparato.',
    installNow: 'I-install Subong',
    installAccepted: 'Nagsugod na ang pag-install sang TulongPH.',
    installDismissed: 'Wala nadayon ang pag-install. Mahimo mo sundon ang mga tikang sa idalom bisan san-o.',
    browserWarningTitle: 'Ara ka bala sa browser sang Facebook, Messenger ukon Instagram?',
    browserWarningBody: 'Buksi anay ang menu (⋮ ukon ⋯). Pilia ang “Open in browser,” “Open in Chrome,” ukon “Open in Safari,” kag sunda ang giya didto.',
    browserTip: 'Kon wala sing opsyon sa pag-install, buksi ini nga pahina sa Chrome ukon Safari.',
    platformSelector: 'Pilia ang giya para sa imo aparato',
    allPlatforms: 'Tanan nga giya',
    androidTab: 'Android',
    iosTab: 'iPhone / iPad',
    androidTitle: 'Android · Google Chrome',
    androidDescription: 'Sunda ang mga tikang sa Chrome sa imo Android nga telepono ukon tablet.',
    androidOpenPrefix: 'Buksi ang ',
    androidOpenSuffix: ' sa Google Chrome.',
    androidSteps: [
      'Pislita ang ⋮ nga menu sa tupad sang address bar.',
      'Pilia ang “Install app” ukon “Add to Home screen.”',
      'Pislita ang “Install” para madugang ang TulongPH sa Home Screen.',
    ],
    iosTitle: 'iPhone / iPad · Apple Safari',
    iosDescription: 'Gamita ang Safari para madugang ang TulongPH sa Home Screen.',
    iosSafariNotice: 'Kinahanglan ang Apple Safari. Buksi anay ang pahina sa Safari kon halin ka sa Facebook, Messenger, Instagram ukon iban nga browser.',
    iosOpenPrefix: 'Buksi ang ',
    iosOpenSuffix: ' gamit ang Apple Safari.',
    iosSteps: [
      'Pislita ang Share button (kahon nga may pana pasaka, ⎋).',
      'I-scroll ang menu kag pislita ang “Add to Home Screen” (＋).',
      'Pislita ang “Add” sa ibabaw sa tuo. Magaguwa ang TulongPH sa Home Screen.',
    ],
    publicComputerTitle: 'Nagausar ka bala sang pisonet ukon pampubliko nga computer?',
    publicComputerBody: 'Indi pag-i-install ang TulongPH sa computer nga ginagamit man sang iban. Panasa ang profile kag mga dokumento antes maghalin.',
    privacyLink: 'Basaha ang Patakaran sa Pribasiya sang Datos',
    footerHome: 'Giya sa Bulig',
  },
  war: {
    returnLabel: '← Balik ha Giya ha Bulig',
    title: 'I-install an TulongPH ha imo cellphone',
    intro: 'Idugang an TulongPH ha Home Screen basi maabrihan dayon an giya bisan maluya an signal ha ospital.',
    benefitsTitle: 'Kay ano nga i-install an TulongPH?',
    benefits: [
      { title: 'Giya bisan maluya an signal', body: 'Kon naabrihan na an app, magagamit an pangkwenta, lista han mga kinahanglan, ngan direktoryo bisan maluya o waray signal.' },
      { title: 'Waray kinahanglan nga app store o account', body: 'Diri kinahanglan mag-download tikang ha Google Play o App Store, maghimo hin account, o mag-log in.' },
      { title: 'Ha imo aparato la an mga rekord', body: 'An impormasyon ngan mga dokumento nga imo iginbutang natitipig la ha imo aparato.' },
    ],
    installed: 'Naka-install na an TulongPH hini nga aparato.',
    installNow: 'I-install Yana',
    installAccepted: 'Nagtikang na an pag-install han TulongPH.',
    installDismissed: 'Waray madayon an pag-install. Mahimo mo sundon an mga lakang ha ubos bisan san-o.',
    browserWarningTitle: 'Aada ka ba ha browser han Facebook, Messenger o Instagram?',
    browserWarningBody: 'Abrihi anay an menu (⋮ o ⋯). Pilia an “Open in browser,” “Open in Chrome,” o “Open in Safari,” ngan sunda didto an giya.',
    browserTip: 'Kon waray opsyon ha pag-install, abrihi ini nga pahina ha Chrome o Safari.',
    platformSelector: 'Pilia an giya para ha imo aparato',
    allPlatforms: 'Ngatanan nga giya',
    androidTab: 'Android',
    iosTab: 'iPhone / iPad',
    androidTitle: 'Android · Google Chrome',
    androidDescription: 'Sunda an mga lakang ha Chrome ha imo Android nga cellphone o tablet.',
    androidOpenPrefix: 'Abrihi an ',
    androidOpenSuffix: ' ha Google Chrome.',
    androidSteps: [
      'Pislita an menu nga ⋮ ha sapit han adres han pahina.',
      'Pilia an “Install app” o “Add to Home screen.”',
      'Pislita an “Install” basi maidugang an TulongPH ha Home Screen.',
    ],
    iosTitle: 'iPhone / iPad · Apple Safari',
    iosDescription: 'Gamita an Safari basi maidugang an TulongPH ha Home Screen.',
    iosSafariNotice: 'Kinahanglan an Apple Safari. Abrihi anay an pahina ha Safari kon tikang ka ha Facebook, Messenger, Instagram o iba nga browser.',
    iosOpenPrefix: 'Abrihi an ',
    iosOpenSuffix: ' ha Apple Safari.',
    iosSteps: [
      'Pislita an Share (kahon nga may pana tipaigbaw, ⎋).',
      'I-scroll an menu ngan pislita an “Add to Home Screen” (＋).',
      'Pislita an “Add” ha igbaw ha tuo. Makikita na an TulongPH ha Home Screen.',
    ],
    publicComputerTitle: 'Nagamit ka ba hin pisonet o pampubliko nga kompyuter?',
    publicComputerBody: 'Ayaw i-install an TulongPH ha kompyuter nga ginagamit liwat han iba. Buraha an imo profile ngan mga dokumento antes bumaya.',
    privacyLink: 'Basaha an Patakaran ha Pribasiya han Datos',
    footerHome: 'Giya ha Bulig',
  },
  ilocano: {
    returnLabel: '← Agsubli iti TulongPH',
    title: 'I-install ti TulongPH iti teleponom',
    intro: 'Iyakar ti TulongPH iti Home Screen tapno nalaka a luktan uray nakapsut ti signal iti ospital.',
    benefitsTitle: 'Apay nga i-install ti TulongPH?',
    benefits: [
      { title: 'Giya uray nakapsut ti signal', body: 'Luktam ti calculator, checklist, ken direktoryo uray nakapsut wenno awan ti signal kalpasan a na-load ti app.' },
      { title: 'Awan ti app store wenno account', body: 'Saan a kasapulan ti Google Play wenno App Store, panagaramid iti account, wenno login.' },
      { title: 'Adda laeng dagiti rekord iti device mo', body: 'Agtaeng laeng iti device mo dagiti impormasion ken dokumento a insuratmo.' },
    ],
    installed: 'Na-install metten ti TulongPH iti daytoy a device.',
    installNow: 'I-install Itatta',
    installAccepted: 'Inrugi ti panag-install ti TulongPH.',
    installDismissed: 'Saan a naituloy ti panag-install. Mabalinmo a suroten dagiti addang iti baba.',
    browserWarningTitle: 'Adda ka iti browser ti Facebook, Messenger, wenno Instagram?',
    browserWarningBody: 'Luktam nga umuna ti menu (⋮ wenno ⋯), pilien ti “Open in browser,” “Open in Chrome,” wenno “Open in Safari,” ket suroten ti giya idiay.',
    browserTip: 'No saan a makita ti install option, luktam daytoy a panid iti Chrome wenno Safari.',
    platformSelector: 'Pilien ti giya para iti device mo',
    allPlatforms: 'Amin a giya',
    androidTab: 'Android',
    iosTab: 'iPhone / iPad',
    androidTitle: 'Android · Google Chrome',
    androidDescription: 'Suroten dagiti addang iti Chrome iti Android phone wenno tablet mo.',
    androidOpenPrefix: 'Luktam ti ',
    androidOpenSuffix: ' iti Google Chrome.',
    androidSteps: [
      'Pinduten ti ⋮ menu iti abay ti address bar.',
      'Pilien ti “Install app” wenno “Add to Home screen.”',
      'Pinduten ti “Install” tapno maikabil ti TulongPH iti Home Screen.',
    ],
    iosTitle: 'iPhone / iPad · Apple Safari',
    iosDescription: 'Usaren ti Safari tapno maikabil ti TulongPH iti Home Screen.',
    iosSafariNotice: 'Kasapulan ti Apple Safari. Luktam nga umuna iti Safari no naggapu ka iti Facebook, Messenger, Instagram, wenno sabali a browser.',
    iosOpenPrefix: 'Luktam ti ',
    iosOpenSuffix: ' babaen ti Apple Safari.',
    iosSteps: [
      'Pinduten ti Share button (kahon nga addaan iti pana nga agpangato, ⎋).',
      'I-scroll ti menu ket pinduten ti “Add to Home Screen” (＋).',
      'Pinduten ti “Add” iti ngato a kannawan. Agparang ti TulongPH iti Home Screen.',
    ],
    publicComputerTitle: 'Agar-aramatka iti pisonet wenno publiko a computer?',
    publicComputerBody: 'Saan nga i-install ti TulongPH iti shared terminal. Punasen ti profile ken dokumento sakbay ti panagawid.',
    privacyLink: 'Basaen ti Data Privacy Charter',
    footerHome: 'Giya ti Tulong',
  },
  en: {
    returnLabel: '← Return to Aid Navigator',
    title: 'Install TulongPH on your phone',
    intro: 'Add TulongPH to your Home Screen so you can open the guide quickly, even when signal is weak in a hospital.',
    benefitsTitle: 'Why install TulongPH?',
    benefits: [
      { title: 'Guidance when signal is weak', body: 'Open the calculator, checklist, and directory when signal is weak or unavailable after the app has loaded.' },
      { title: 'No app store or account', body: 'You do not need Google Play or the App Store, an account, or a login.' },
      { title: 'Your records stay on your device', body: 'Information and documents you enter remain on your device.' },
    ],
    installed: 'TulongPH is already installed on this device.',
    installNow: 'Install Now',
    installAccepted: 'TulongPH installation started.',
    installDismissed: 'Installation was not completed. You can follow the steps below at any time.',
    browserWarningTitle: 'Are you using Facebook, Messenger, or Instagram’s browser?',
    browserWarningBody: 'Open the menu (⋮ or ⋯), choose “Open in browser,” “Open in Chrome,” or “Open in Safari,” then follow the guide there.',
    browserTip: 'If you do not see an install option, open this page in Chrome or Safari.',
    platformSelector: 'Choose your device',
    allPlatforms: 'All guides',
    androidTab: 'Android',
    iosTab: 'iPhone / iPad',
    androidTitle: 'Android · Google Chrome',
    androidDescription: 'Follow these steps in Chrome on your Android phone or tablet.',
    androidOpenPrefix: 'Open ',
    androidOpenSuffix: ' in Google Chrome.',
    androidSteps: [
      'Tap the ⋮ menu beside the address bar.',
      'Choose “Install app” or “Add to Home screen.”',
      'Tap “Install” to add TulongPH to your Home Screen.',
    ],
    iosTitle: 'iPhone / iPad · Apple Safari',
    iosDescription: 'Use Safari to add TulongPH to your Home Screen.',
    iosSafariNotice: 'Apple Safari is required. Open this page in Safari first if you came from Facebook, Messenger, Instagram, or another browser.',
    iosOpenPrefix: 'Open ',
    iosOpenSuffix: ' in Apple Safari.',
    iosSteps: [
      'Tap the Share button (a box with an up arrow, ⎋).',
      'Scroll the menu and tap “Add to Home Screen” (＋).',
      'Tap “Add” in the top-right corner. TulongPH will appear on your Home Screen.',
    ],
    publicComputerTitle: 'Using a pisonet or public computer?',
    publicComputerBody: 'Do not install TulongPH on a shared terminal. Clear your profile and documents before you leave.',
    privacyLink: 'Read the Data Privacy Charter',
    footerHome: 'Aid Navigator',
  },
};

export default function InstallPage() {
  const [language, setLanguage] = useState<Language>('taglish');
  const [platform, setPlatform] = useState<InstallPlatform>('all');
  const [standalone, setStandalone] = useState(false);
  const [inAppBrowser, setInAppBrowser] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installStatus, setInstallStatus] = useState<'installAccepted' | 'installDismissed' | 'browserTip'>();

  useEffect(() => {
    const syncLanguage = () => {
      try {
        const saved = localStorage.getItem('tulong_lang');
        const restoredLanguage = isLanguage(saved) ? saved : 'taglish';
        setLanguage(restoredLanguage);
        document.documentElement.lang = getHtmlLang(restoredLanguage);
      } catch {
        setLanguage('taglish');
        document.documentElement.lang = getHtmlLang('taglish');
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'tulong_lang' || event.key === null) syncLanguage();
    };
    const onDataCleared = () => window.location.replace('/install');

    queueMicrotask(syncLanguage);
    window.addEventListener('storage', onStorage);
    window.addEventListener('tulongph-data-cleared', onDataCleared);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('tulongph-data-cleared', onDataCleared);
    };
  }, []);

  useEffect(() => subscribeToInstallPrompt(setInstallPrompt), []);

  useEffect(() => {
    const mobileViewport = window.matchMedia('(max-width: 767px)');
    const detectDevice = () => {
      const userAgent = navigator.userAgent;
      setStandalone(
        window.matchMedia('(display-mode: standalone)').matches
        || (navigator as Navigator & { standalone?: boolean }).standalone === true,
      );
      setInAppBrowser(/FBAN|FBAV|Instagram|Messenger/i.test(userAgent));
      if (!mobileViewport.matches) setPlatform('all');
      else if (/Android/i.test(userAgent)) setPlatform('android');
      else if (/iPhone|iPad|iPod/i.test(userAgent)) setPlatform('ios');
      else setPlatform('all');
    };
    const onAppInstalled = () => {
      setStandalone(true);
      setInstallPrompt(null);
    };

    detectDevice();
    mobileViewport.addEventListener('change', detectDevice);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      mobileViewport.removeEventListener('change', detectDevice);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const languageInfo = supportedLanguages.find(({ id }) => id === language) ?? supportedLanguages[0];
  const nextLanguageInfo = supportedLanguages.find(({ id }) => id === getNextLanguage(language)) ?? supportedLanguages[0];
  const text = copy[language];
  const posterCopy = posterUiCopy[language];
  const [posterError, setPosterError] = useState<'wipeError' | 'genericError'>();
  const qrMatrix = useMemo(() => encodeQrVersion3M(INSTALL_URL), []);

  function handleDownloadPoster() {
    setPosterError(undefined);
    if (isWipingInProgress() || isWipeFailedFrozen()) {
      setPosterError('wipeError');
      return;
    }
    void import('@/lib/pdf/qrPosterPdfBuilder')
      .then(({ downloadQrPosterPdf }) => downloadQrPosterPdf(language))
      .catch(() => setPosterError('genericError'));
  }

  const changeLanguage = () => {
    const nextLanguage = getNextLanguage(language);
    setLanguage(nextLanguage);
    document.documentElement.lang = getHtmlLang(nextLanguage);
    try {
      localStorage.setItem('tulong_lang', nextLanguage);
    } catch {
      // The page remains usable when browser storage is unavailable.
    }
  };

  const runInstallPrompt = async () => {
    const prompt = takeInstallPrompt();
    if (!prompt) return;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      setInstallStatus(choice.outcome === 'accepted' ? 'installAccepted' : 'installDismissed');
    } catch {
      setInstallStatus('browserTip');
    } finally {
      setInstallPrompt(null);
    }
  };

  const platformTabs: { id: InstallPlatform; label: string; elementId: string }[] = [
    { id: 'all', label: text.allPlatforms, elementId: 'install-tab-all' },
    { id: 'android', label: text.androidTab, elementId: 'install-tab-android' },
    { id: 'ios', label: text.iosTab, elementId: 'install-tab-ios' },
  ];

  return (
    <CivicPageShell
      className="install-page"
      navigation={(
        <header className="sticky top-0 z-40 border-b border-[#E2DFD6] bg-white/95 shadow-2xs backdrop-blur-md">
          <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6 lg:px-8">
            <Link prefetch={false}
              href="/"
              className="inline-flex min-h-[44px] max-w-full min-w-0 items-center gap-2 rounded-xl border border-[#E2DFD6] bg-[#F3F2EC] px-3.5 py-2 text-xs font-bold text-slate-800 transition-colors hover:bg-[#EAE8E0] focus-ring sm:text-sm"
              title={text.returnLabel.replace('← ', '')}
            >
              <ArrowLeft className="h-4 w-4 shrink-0 text-blue-900" aria-hidden="true" />
              <span className="min-w-0">{text.returnLabel.replace('← ', '')}</span>
            </Link>
            <button
              type="button"
              onClick={changeLanguage}
              className="inline-flex h-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#E2DFD6] bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-stone-50 focus-ring"
              title={`Current language: ${languageInfo.label}. Switch to ${nextLanguageInfo.label}`}
            >
              <Languages className="h-4 w-4 shrink-0 text-blue-900" aria-hidden="true" />
              <span className="font-bold">{languageInfo.shortLabel}</span>
            </button>
          </div>
        </header>
      )}
      footer={(
        <footer className="border-t border-[#E2DFD6] bg-white py-5 text-xs text-slate-600">
          <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 sm:px-6 lg:px-8">
            <span className="font-semibold text-slate-800">TulongPH · {text.footerHome}</span>
            <Link prefetch={false} href="/privacy" className="inline-flex min-h-[44px] items-center rounded font-semibold text-blue-900 underline focus-ring">
              {text.privacyLink}
            </Link>
          </div>
        </footer>
      )}
    >
      <section className="min-w-0 rounded-2xl border border-[#E2DFD6] bg-white p-5 shadow-xs sm:p-8">
        <div className="mx-auto max-w-3xl space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3F2EC] text-blue-900">
            <Smartphone className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{text.title}</h1>
          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-700 sm:text-base">{text.intro}</p>
          <Link prefetch={false}
            href={INSTALL_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] max-w-full items-center justify-center break-all rounded-lg px-2 text-sm font-semibold text-blue-900 underline focus-ring"
          >
            TulongPH {INSTALL_URL}
          </Link>
          {standalone ? (
            <p role="status" className="mx-auto inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-950">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />{text.installed}
            </p>
          ) : installPrompt ? (
            <button type="button" onClick={() => void runInstallPrompt()} className="mx-auto inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-blue-800 focus-ring">
              <Download className="h-4 w-4" aria-hidden="true" />{text.installNow}
            </button>
          ) : null}
          {installStatus && <p role="status" aria-live="polite" className="text-sm font-medium text-slate-700">{text[installStatus]}</p>}
        </div>
      </section>

      <section aria-labelledby="install-benefits-title" className="space-y-3">
        <h2 id="install-benefits-title" className="text-lg font-bold text-slate-900">{text.benefitsTitle}</h2>
        <div className="grid min-w-0 gap-3 md:grid-cols-3">
          {text.benefits.map((benefit, index) => {
            const Icon = [WifiOff, Download, ShieldCheck][index];
            return (
              <article key={benefit.title} className="min-w-0 rounded-xl border border-[#E2DFD6] bg-white p-4">
                <Icon className="mb-3 h-5 w-5 text-blue-900" aria-hidden="true" />
                <h3 className="mb-1 font-bold text-slate-900">{benefit.title}</h3>
                <p className="text-sm leading-relaxed text-slate-700">{benefit.body}</p>
              </article>
            );
          })}
        </div>
      </section>

      <aside aria-labelledby="install-browser-note-title" className={`rounded-xl border border-[#E2DFD6] border-l-4 bg-[#F3F2EC] p-4 text-slate-800 ${inAppBrowser ? 'border-l-amber-700' : 'border-l-blue-900'}`}>
        <h2 id="install-browser-note-title" className="font-bold">{text.browserWarningTitle}</h2>
        <p className="mt-1 text-sm leading-relaxed">{text.browserWarningBody}</p>
        {!inAppBrowser && <p className="mt-2 text-sm font-semibold text-slate-700">{text.browserTip}</p>}
      </aside>

      <section aria-labelledby="install-guides-title" className="space-y-4">
        <div>
          <h2 id="install-guides-title" className="text-xl font-bold text-slate-900">{text.platformSelector}</h2>
          <p className="mt-1 text-sm text-slate-600">{text.browserTip}</p>
        </div>
        <div role="group" aria-label={text.platformSelector} className="flex flex-wrap gap-2">
          {platformTabs.map((tab) => (
            <button
              key={tab.id}
              id={tab.elementId}
              type="button"
              aria-pressed={platform === tab.id}
              aria-controls="install-guide-panels"
              onClick={() => setPlatform(tab.id)}
              className={`inline-flex min-h-[44px] items-center justify-center rounded-xl border px-4 py-2 text-sm font-semibold transition-colors focus-ring ${platform === tab.id ? 'border-blue-900 bg-blue-900 text-white' : 'border-[#E2DFD6] bg-white text-slate-700 hover:bg-stone-50'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div id="install-guide-panels" className="grid min-w-0 gap-4 xl:grid-cols-2">
          {(platform === 'all' || platform === 'android') && (
            <section id="install-panel-android" className="min-w-0 rounded-2xl border border-[#E2DFD6] bg-white p-4 shadow-xs sm:p-6">
              <div className="mb-4 flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3F2EC] text-blue-900"><Smartphone className="h-5 w-5" aria-hidden="true" /></span>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900">{text.androidTitle}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{text.androidDescription}</p>
                </div>
              </div>
              <ol className="space-y-3">
                <li className="flex min-w-0 gap-3 text-sm leading-relaxed text-slate-800">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F3F2EC] text-xs font-bold text-blue-900">1</span>
                  <p className="min-w-0 break-words">{text.androidOpenPrefix}<a href={INSTALL_URL} target="_blank" rel="noreferrer" className="break-all font-semibold text-blue-900 underline focus-ring">TulongPH {INSTALL_URL}</a>{text.androidOpenSuffix}</p>
                </li>
                {text.androidSteps.map((step, index) => (
                  <li key={step} className="flex min-w-0 gap-3 text-sm leading-relaxed text-slate-800">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F3F2EC] text-xs font-bold text-blue-900">{index + 2}</span>
                    <p className="min-w-0">{step}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {(platform === 'all' || platform === 'ios') && (
            <section id="install-panel-ios" className="min-w-0 rounded-2xl border border-[#E2DFD6] bg-white p-4 shadow-xs sm:p-6">
              <div className="mb-4 flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3F2EC] text-blue-900"><Share2 className="h-5 w-5" aria-hidden="true" /></span>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900">{text.iosTitle}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{text.iosDescription}</p>
                </div>
              </div>
              <p className="mb-4 rounded-lg border border-[#E2DFD6] bg-[#F3F2EC] p-3 text-sm leading-relaxed text-slate-800">{text.iosSafariNotice}</p>
              <ol className="space-y-3">
                <li className="flex min-w-0 gap-3 text-sm leading-relaxed text-slate-800">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F3F2EC] text-xs font-bold text-blue-900">1</span>
                  <p className="min-w-0 break-words">{text.iosOpenPrefix}<a href={INSTALL_URL} target="_blank" rel="noreferrer" className="break-all font-semibold text-blue-900 underline focus-ring">TulongPH {INSTALL_URL}</a>{text.iosOpenSuffix}</p>
                </li>
                {text.iosSteps.map((step, index) => (
                  <li key={step} className="flex min-w-0 gap-3 text-sm leading-relaxed text-slate-800">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F3F2EC] text-xs font-bold text-blue-900">{index + 2}</span>
                    <p className="min-w-0">{step}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </section>

      <section aria-labelledby="qr-poster-kit-title" className="rounded-2xl border border-[#E2DFD6] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="shrink-0 self-center sm:self-start rounded-xl border border-[#E2DFD6] bg-white p-2 shadow-2xs">
            <svg
              role="img"
              aria-label={posterCopy.svgAriaLabel}
              viewBox="0 0 37 37"
              className="h-36 w-36 sm:h-40 sm:w-40"
              shapeRendering="crispEdges"
            >
              <rect x="0" y="0" width="37" height="37" fill="#FFFFFF" />
              {qrMatrix.modules.map((row, rIdx) =>
                row.map((dark, cIdx) =>
                  dark ? <rect key={`${rIdx}-${cIdx}`} x={cIdx + 4} y={rIdx + 4} width="1" height="1" fill="#0F172A" /> : null
                )
              )}
            </svg>
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <h2 id="qr-poster-kit-title" className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <QrCode className="h-5 w-5 text-blue-900 shrink-0" aria-hidden="true" />
              <span>{posterCopy.title}</span>
            </h2>
            <p className="text-sm leading-relaxed text-slate-700">{posterCopy.body}</p>
            <p className="text-xs font-semibold text-slate-600">{posterCopy.footerNote} · {INSTALL_URL}</p>
            <div>
              <button
                type="button"
                onClick={handleDownloadPoster}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-blue-800 focus-ring cursor-pointer"
              >
                <FileDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{posterCopy.downloadLabel}</span>
              </button>
            </div>
            {posterError && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
                {posterCopy[posterError]}
              </p>
            )}
          </div>
        </div>
      </section>

      <aside aria-labelledby="install-public-computer-title" className="rounded-xl border border-[#E2DFD6] border-l-4 border-l-blue-900 bg-[#F3F2EC] p-4 text-slate-800">
        <h2 id="install-public-computer-title" className="font-bold">{text.publicComputerTitle}</h2>
        <p className="mt-1 text-sm leading-relaxed">{text.publicComputerBody}</p>
        <Link prefetch={false} href="/privacy" className="mt-2 inline-flex min-h-[44px] items-center gap-1 font-semibold text-blue-900 underline focus-ring">
          {text.privacyLink}<span aria-hidden="true">↗</span>
        </Link>
      </aside>
    </CivicPageShell>
  );
}
