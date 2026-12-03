import { jsPDF } from 'jspdf';
import type { Language, LocalizedMap } from '../i18n.ts';
import { encodeQrVersion3M } from '../qrCode.ts';
import { isWipeFailedFrozen, isWipingInProgress } from '../storage.ts';
import { packetAscii } from './pdfPrimitives.ts';

export const QR_POSTER_URL = 'https://tulongph.vercel.app';

interface PosterCopy {
  badge: string;
  headline: string;
  subheadline: string;
  scanLabel: string;
  pillarsTitle: string;
  pillars: [string, string, string];
  footerTrust: string;
  footerDisclaimer: string;
}

const POSTER_COPY: LocalizedMap<PosterCopy> = {
  taglish: {
    badge: 'TULONGPH - LIBRENG GABAY SA AYUDA NG GOBYERNO',
    headline: 'Kailangan ng Tulong sa Ospital, Paaralan, o Trabaho?',
    subheadline: 'I-scan ang QR code para makita ang libreng gabay, kalkulasyon, checklist, at direktoryo ng mga opisyal na ahensya.',
    scanLabel: 'I-SCAN GAMIT ANG CAMERA NG TELEPONO',
    pillarsTitle: 'Ano ang makikita sa TulongPH:',
    pillars: [
      '1. Ospital at Kalusugan: PhilHealth, Malasakit Center (MAIP), PCSO MAP, DSWD AICS, at 200+ Malasakit hospitals.',
      '2. Edukasyon at Scholarship: Free Higher Education, CHED/UniFAST TES, DOST-SEI, TESDA, SHS Voucher, at LGU scholarships.',
      '3. Manggagawa at OFW: SSS, GSIS, Pag-IBIG, ECC, DOLE SEnA unpaid wages, TUPAD, OWWA, at DMW AKSYON.',
    ],
    footerTrust: 'Libre. Walang Login. Gumagana Offline. Walang Fixer.',
    footerDisclaimer: 'Independiyenteng civic utility. Ang aktwal na tulong pinansyal ay mula lamang sa mga opisyal na ahensya ng gobyerno.',
  },
  cebuano: {
    badge: 'TULONGPH - LIBRENG GIYA SA TABANG SA GOBYERNO',
    headline: 'Nagkinahanglan og Tabang sa Ospital, Eskwelahan, o Trabaho?',
    subheadline: 'I-scan ang QR code aron makita ang libreng giya, kalkulasyon, checklist, ug direktoryo sa opisyal nga mga ahensya.',
    scanLabel: 'I-SCAN GAMIT ANG CAMERA SA TELEPONO',
    pillarsTitle: 'Unsa ang makita sa TulongPH:',
    pillars: [
      '1. Ospital ug Panglawas: PhilHealth, Malasakit Center (MAIP), PCSO MAP, DSWD AICS, ug 200+ Malasakit hospitals.',
      '2. Edukasyon ug Scholarship: Free Higher Education, CHED/UniFAST TES, DOST-SEI, TESDA, SHS Voucher, ug LGU scholarships.',
      '3. Manggagawa ug OFW: SSS, GSIS, Pag-IBIG, ECC, DOLE SEnA, TUPAD, OWWA, ug DMW AKSYON.',
    ],
    footerTrust: 'Libre. Walay Login. Mogana Offline. Walay Fixer.',
    footerDisclaimer: 'Independiyenteng civic utility. Ang aktuwal nga tabang pinansyal gikan lamang sa opisyal nga mga ahensya sa gobyerno.',
  },
  ilocano: {
    badge: 'TULONGPH - LIBRE A GIYA ITI TULONG TI GOBYERNO',
    headline: 'Masapul ti Tulong iti Ospital, Eskuwaan, wenno Trabaho?',
    subheadline: 'I-scan ti QR code tapno makita ti libre a giya, kalkulasion, checklist, ken direktoryo dagiti opisial nga ahensia.',
    scanLabel: 'I-SCAN BABAEN TI CAMERA TI TELEPONO',
    pillarsTitle: 'Ania ti masarakan iti TulongPH:',
    pillars: [
      '1. Ospital ken Salun-at: PhilHealth, Malasakit Center (MAIP), PCSO MAP, DSWD AICS, ken 200+ Malasakit hospitals.',
      '2. Edukasion ken Scholarship: Free Higher Education, CHED/UniFAST TES, DOST-SEI, TESDA, SHS Voucher, ken LGU scholarships.',
      '3. Mangmangged ken OFW: SSS, GSIS, Pag-IBIG, ECC, DOLE SEnA, TUPAD, OWWA, ken DMW AKSYON.',
    ],
    footerTrust: 'Libre. Awan Login. Agandar Offline. Awan Fixer.',
    footerDisclaimer: 'Independiente a civic utility. Ti pudno a tulong pinansial ket aggapu laeng kadagiti opisial nga ahensia ti gobyerno.',
  },
  en: {
    badge: 'TULONGPH - FREE PHILIPPINE GOVERNMENT AID NAVIGATOR',
    headline: 'Need Help with Hospital Bills, Tuition, or Worker Claims?',
    subheadline: 'Scan this QR code for free step-by-step aid calculators, document checklists, and official agency directories.',
    scanLabel: 'SCAN WITH YOUR PHONE CAMERA',
    pillarsTitle: 'What you can access on TulongPH:',
    pillars: [
      '1. Medical & Hospital Aid: PhilHealth, Malasakit Center (MAIP), PCSO MAP, DSWD AICS, and 200+ Malasakit hospitals.',
      '2. Education & Scholarships: Free Higher Education, CHED/UniFAST TES, DOST-SEI, TESDA, SHS Voucher, and LGU scholarships.',
      '3. Workers & OFWs: SSS, GSIS, Pag-IBIG, ECC, DOLE SEnA unpaid wages, TUPAD, OWWA, and DMW AKSYON.',
    ],
    footerTrust: 'Free. No Login. Works Offline. No Fixers.',
    footerDisclaimer: 'Independent civic utility. Actual financial assistance is evaluated and granted solely by official government agencies.',
  },
};

export function getQrPosterCopy(language: Language): PosterCopy {
  return POSTER_COPY[language] ?? POSTER_COPY.taglish;
}

export function buildQrPosterPdf(language: Language = 'taglish'): jsPDF {
  if (isWipingInProgress() || isWipeFailedFrozen()) {
    throw new Error('Poster generation is disabled while privacy wipe is active or incomplete.');
  }

  const copy = getQrPosterCopy(language);
  const qr = encodeQrVersion3M(QR_POSTER_URL);

  // Single-page low-ink monochrome A4 poster (210mm x 297mm)
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;

  // Clean monochrome border frame
  doc.setDrawColor(30, 30, 30);
  doc.setLineWidth(0.5);
  doc.rect(12, 12, pageWidth - 24, 297 - 24);

  // Top badge
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(packetAscii(copy.badge), pageWidth / 2, 24, { align: 'center' });

  doc.setLineWidth(0.3);
  doc.line(margin, 28, pageWidth - margin, 28);

  // Headline
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  const headlineLines = doc.splitTextToSize(packetAscii(copy.headline), contentWidth);
  doc.text(headlineLines, pageWidth / 2, 40, { align: 'center' });

  let y = 40 + headlineLines.length * 8 + 2;

  // Subheadline
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  const subLines = doc.splitTextToSize(packetAscii(copy.subheadline), contentWidth);
  doc.text(subLines, pageWidth / 2, y, { align: 'center' });
  y += subLines.length * 5.5 + 6;

  // Vector QR code with 4-module quiet zone (total 37 x 37 modules)
  const quiet = 4;
  const totalModules = qr.size + quiet * 2; // 37
  const qrBoxMm = 92.5; // 2.5mm per module -> ultra-crisp scannability from 1+ meter
  const moduleMm = qrBoxMm / totalModules;
  const qrOriginX = (pageWidth - qrBoxMm) / 2;
  const qrOriginY = y;

  // Quiet zone white box + thin outline
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(0.4);
  doc.rect(qrOriginX, qrOriginY, qrBoxMm, qrBoxMm, 'FD');

  // Dark QR modules
  doc.setFillColor(0, 0, 0);
  for (let row = 0; row < qr.size; row += 1) {
    for (let col = 0; col < qr.size; col += 1) {
      if (qr.modules[row][col]) {
        doc.rect(
          qrOriginX + (col + quiet) * moduleMm,
          qrOriginY + (row + quiet) * moduleMm,
          moduleMm,
          moduleMm,
          'F'
        );
      }
    }
  }

  y = qrOriginY + qrBoxMm + 7;

  // Scan label & canonical URL
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(packetAscii(copy.scanLabel), pageWidth / 2, y, { align: 'center' });
  y += 7;
  doc.setFontSize(15);
  doc.text(QR_POSTER_URL, pageWidth / 2, y, { align: 'center' });
  y += 10;

  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // 3 Pillar Bullets
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(packetAscii(copy.pillarsTitle), margin, y);
  y += 6.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  for (const bullet of copy.pillars) {
    const bulletLines = doc.splitTextToSize(packetAscii(bullet), contentWidth);
    doc.text(bulletLines, margin, y);
    y += bulletLines.length * 5 + 3.5;
  }

  // Bottom trust & disclaimer footer
  const footerY = 266;
  doc.setLineWidth(0.4);
  doc.line(margin, footerY - 6, pageWidth - margin, footerY - 6);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(packetAscii(copy.footerTrust), pageWidth / 2, footerY, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const discLines = doc.splitTextToSize(packetAscii(copy.footerDisclaimer), contentWidth);
  doc.text(discLines, pageWidth / 2, footerY + 6, { align: 'center' });

  return doc;
}

export function downloadQrPosterPdf(language: Language = 'taglish'): void {
  const doc = buildQrPosterPdf(language);
  doc.save(`TulongPH-QR-Poster-${language}.pdf`);
}
