import type { Language } from '@/lib/i18n';

type Pillar = 'medical' | 'education' | 'worker';

interface GuideCopy {
  destination: string;
  papers: string[];
  script: string;
}

const copy: Record<Language, {
  quickStart: string;
  glossary: string;
  actions: [string, string, string];
  optional: string;
  guides: Record<Pillar, GuideCopy>;
  glossaryTerms: Record<Pillar, [string, string][]>;
}> = {
  taglish: {
    quickStart: 'Unang Gagawin Ngayong Araw: 1-2-3 Quick Guide',
    glossary: 'Ano ang ibig sabihin ng mga salitang ito? (Simpleng Paliwanag)',
    actions: ['Saan Unang Pupunta', 'Anong Mga Papel ang Dapat Hawak', 'Ano ang Sasabihin sa Counter'],
    optional: 'Buksan ang simpleng paliwanag',
    guides: {
      medical: {
        destination: 'Pumunta sa Medical Social Service desk',
        papers: ['Pinakabagong running bill o Statement of Account (SOA)', 'Clinical Abstract o medical summary na pirmado ng doktor', 'PhilHealth record at valid ID ng pasyente o kinatawan'],
        script: '“Magpapatulong po kami sa bayarin. Saan po kami magpapasa ng bill at medical summary para sa assessment?”',
      },
      education: {
        destination: 'Pumunta sa registrar o scholarship desk ng paaralan',
        papers: ['School ID o proof of enrollment', 'Pinakabagong grades o report card', 'Patunay ng kita o barangay indigency kung hinihingi'],
        script: '“Mag-aaral po ako at nais kong malaman kung anong tuition help o scholarship ang bukas para sa school at course ko.”',
      },
      worker: {
        destination: 'Magsimula sa SSS o Pag-IBIG branch, o sa opisyal na member portal para sa napili mong loan o claim',
        papers: ['Valid ID at SSS o Pag-IBIG number', 'Contribution record o payslip', 'Medical certificate, employer record, o loan disclosure ayon sa iyong sitwasyon'],
        script: '“Gusto ko pong ipa-check ang hulog ko at malaman kung anong claim o loan ang maaari kong ihanda.”',
      },
    },
    glossaryTerms: {
      medical: [
        ['Running Bill / SOA', 'Listahan ng singil sa ospital habang naka-admit o ang pinal na statement bago umuwi.'],
        ['Clinical Abstract', 'Maikling buod ng sakit, gamutan, at plano na ginagawa at pinipirmahan ng doktor.'],
        ['Guarantee Letter / GL', 'Liham ng ahensiya na nagsasabing magbibigay ito ng tulong sa ospital kapag naaprubahan.'],
        ['No Balance Billing / NBB', 'Patakarang maaaring sumaklaw sa bayarin ng kwalipikadong pasyente. Itanong sa Malasakit o social service desk kung sakop ang inyong kaso.'],
        ['Barangay Indigency', 'Sertipiko mula sa barangay tungkol sa kalagayan ng pamilya; itanong kung kailangan ito.'],
      ],
      education: [
        ['SUC / LUC', 'Pampublikong state university o lokal na pamantasan/kolehiyo.'],
        ['TES / TDP', 'Mga programang nagbibigay ng tulong-paaral o allowance sa ilang kwalipikadong college student.'],
        ['Barangay Indigency', 'Sertipiko mula sa barangay tungkol sa kalagayan ng pamilya; maaaring hingin sa aplikasyon.'],
        ['4Ps / Listahanan', 'Mga talaan ng programang panlipunan at pamilyang tinukoy para sa suporta.'],
      ],
      worker: [
        ['DOLE SEnA', 'Libreng unang pag-uusap na pinapamagitan ng DOLE para subukang ayusin ang alitan sa trabaho.'],
        ['SSS MSC', 'Salary bracket na ginagamit ng SSS sa ilang kuwenta; maaaring iba ito sa aktuwal na sahod.'],
        ['ECC', 'Employees’ Compensation: benepisyo para sa kwalipikadong sakit o pinsalang may kaugnayan sa trabaho.'],
        ['Contingency semester', 'Panahong ginagamit ng SSS bilang batayan bago ang panganganak, sakit, o ibang claim.'],
        ['Authorized cause', 'Dahilan ng pagtanggal na kinikilala sa batas, gaya ng pagsasara o pagtitipid ng kumpanya.'],
      ],
    },
  },
  cebuano: {
    quickStart: 'Unang Buhaton Karong Adlawa: 1-2-3 nga Giya',
    glossary: 'Unsa ang kahulogan niining mga pulonga? (Yano nga Pasabot)',
    actions: ['Asa Una Moadto', 'Mga Papeles nga Dad-on', 'Unsa ang Isulti sa Opisina'],
    optional: 'Ablihi ang yano nga mga pasabot',
    guides: {
      medical: {
        destination: 'Adto sa Medical Social Service desk',
        papers: ['Pinakabag-ong running bill o Statement of Account (SOA)', 'Clinical Abstract o medical summary nga gipirmahan sa doktor', 'Rekord sa PhilHealth ug balidong ID sa pasyente o representante'],
        script: '“Mangayo unta kami og tabang sa bayranan. Asa namo ipasa ang bill ug medical summary aron masusi?”',
      },
      education: {
        destination: 'Adto sa registrar o scholarship desk sa eskwelahan',
        papers: ['School ID o pamatuod nga naka-enroll', 'Pinakabag-ong grado o report card', 'Pamatuod sa kita o barangay indigency kon pangayoon'],
        script: '“Mopadayon ko sa pag-eskwela. Unsang tabang sa matrikula o scholarship ang abli para sa akong eskwelahan ug kurso?”',
      },
      worker: {
        destination: 'Sugdi sa SSS o Pag-IBIG branch, o opisyal nga member portal para sa imong loan o claim',
        papers: ['Balidong ID ug numero sa SSS o Pag-IBIG', 'Rekord sa hulog o payslip', 'Medical certificate, rekord sa employer, o loan disclosure sumala sa sitwasyon'],
        script: '“Palihog susiha ang akong mga hulog ug unsang claim o loan ang akong maandam.”',
      },
    },
    glossaryTerms: {
      medical: [
        ['Running Bill / SOA', 'Lista sa bayranan samtang na-admit o ang katapusang statement sa dili pa mouli.'],
        ['Clinical Abstract', 'Mubo nga pagsaysay sa sakit, pagtambal ug plano sa pag-atiman nga gipirmahan sa doktor.'],
        ['Guarantee Letter / GL', 'Sulat nga nagpamatuod nga motabang ang ahensiya sa ospital kon maaprobahan.'],
        ['No Balance Billing / NBB', 'Lagda nga mahimong motabon sa bayranan sa kwalipikadong pasyente. Pangutana sa Malasakit o social service desk kon sakop ang inyong kaso.'],
        ['Barangay Indigency', 'Sertipiko gikan sa barangay bahin sa kahimtang sa pamilya; pangutana kon gikinahanglan.'],
      ],
      education: [
        ['SUC / LUC', 'State university o lokal nga pampublikong unibersidad o kolehiyo.'],
        ['TES / TDP', 'Mga programa nga naghatag og tabang sa tuition o allowance sa pipila ka kwalipikadong college student.'],
        ['Barangay Indigency', 'Sertipiko gikan sa barangay bahin sa kahimtang sa pamilya; usahay pangayoon sa aplikasyon.'],
        ['4Ps / Listahanan', 'Mga rekord sa programa sa tabang ug sa mga pamilyang giilang nanginahanglan og suporta.'],
      ],
      worker: [
        ['DOLE SEnA', 'Libre nga unang pakig-istorya nga tabangan sa DOLE aron sulayan og husay ang problema sa trabaho.'],
        ['SSS MSC', 'Han-ay sa sweldo nga gamiton sa SSS sa pipila ka kuwenta. Mahimong lahi kini sa tinuod nga sweldo.'],
        ['ECC', 'Employees’ Compensation: benepisyo para sa kwalipikadong sakit o kadaot nga may kalabotan sa trabaho.'],
        ['Contingency semester', 'Panahon nga gigamit sa SSS isip basihan sa dili pa ang pagpanganak, sakit, o laing claim.'],
        ['Authorized cause', 'Rason sa pagtangtang sa trabaho nga gitugot sa balaod, sama sa pagsira o pagmenos sa gasto sa kompanya.'],
      ],
    },
  },
  hil: {
    quickStart: 'Una nga Himuon Subong: Giya sa Tatlo ka Tikang',
    glossary: 'Ano ang buot silingon sang sini nga mga tinaga? (Simple nga Paathag)',
    actions: ['Diin Una Makadto', 'Ano nga mga Papeles ang Dal-on', 'Ano ang Ihambal sa Opisina'],
    optional: 'Buksi ang simple nga mga paathag',
    guides: {
      medical: {
        destination: 'Magkadto sa Medical Social Service desk',
        papers: ['Pinakabag-o nga running bill ukon Statement of Account (SOA)', 'Clinical Abstract ukon sumaryo sang balatian nga ginpirmahan sang doktor', 'Rekord sang PhilHealth kag balido nga ID sang pasyente ukon representante'],
        script: '“Mangayo kami kuntani sang bulig sa balayran. Diin namon mapasa ang bill kag sumaryo sang balatian para mausisa?”',
      },
      education: {
        destination: 'Magkadto sa registrar ukon scholarship desk sang eskwelahan',
        papers: ['School ID ukon pamatuod nga naka-enroll', 'Pinakabag-o nga grado ukon report card', 'Pamatuod sang kita ukon barangay indigency kon pangayuon'],
        script: '“Mapadayon ako sa pag-eskwela. Ano nga bulig sa matrikula ukon scholarship ang bukas para sa akon eskwelahan kag kurso?”',
      },
      worker: {
        destination: 'Magsugod sa sanga sang SSS ukon Pag-IBIG, ukon sa opisyal nga portal para sa imo loan ukon claim',
        papers: ['Balido nga ID kag numero sang SSS ukon Pag-IBIG', 'Rekord sang hulog ukon payslip', 'Medical certificate, rekord sang amo ukon loan disclosure suno sa imo sitwasyon'],
        script: '“Palihog usisaa ang akon mga hulog kag sugiri ako kon ano nga claim ukon loan ang mapreparar ko.”',
      },
    },
    glossaryTerms: {
      medical: [
        ['Running Bill / SOA', 'Listahan sang singil samtang ara sa ospital, ukon katapusan nga listahan antes magpauli.'],
        ['Clinical Abstract', 'Malip-ot nga sumaryo sang balatian, pagbulong kag plano sa pag-atipan nga ginpirmahan sang doktor.'],
        ['Guarantee Letter / GL', 'Sulat nga nagasiling nga magabulig ang ahensya sa pagbayad sa ospital kon maaprubahan ang pangabay.'],
        ['No Balance Billing / NBB', 'Patakaran nga mahimo magsakop sa balayran sang kwalipikado nga pasyente. Mamangkot sa Malasakit ukon social service desk kon sakop ang inyo kaso.'],
        ['Barangay Indigency', 'Sertipiko halin sa barangay parte sa kahimtangan sang pamilya. Mamangkot kon kinahanglan ini.'],
      ],
      education: [
        ['SUC / LUC', 'Pampubliko nga unibersidad ukon kolehiyo nga ginadumalahan sang estado ukon lokal nga gobyerno.'],
        ['TES / TDP', 'Mga programa nga nagahatag sang bulig sa matrikula ukon allowance sa pila ka kwalipikado nga estudyante sa kolehiyo.'],
        ['Barangay Indigency', 'Sertipiko halin sa barangay parte sa kahimtangan sang pamilya nga mahimo pangayuon sa aplikasyon.'],
        ['4Ps / Listahanan', 'Programa sang bulig kag listahan nga ginagamit sa pagkilala sang mga pamilya nga nagakinahanglan sang suporta.'],
      ],
      worker: [
        ['DOLE SEnA', 'Libre nga una nga pag-istoryahanay sa bulig sang DOLE para masulbad ang problema sa trabaho.'],
        ['SSS MSC', 'Han-ay sang sweldo nga ginagamit sang SSS sa pila ka pagkalkula. Mahimo ini maglain sa aktuwal nga sweldo.'],
        ['ECC', 'Employees’ Compensation: benepisyo para sa kwalipikado nga balatian ukon pilas nga may kaangtanan sa trabaho.'],
        ['Contingency semester', 'Panahon nga ginabasihan sang SSS antes sang pagpanganak, pagbalatian ukon iban nga claim.'],
        ['Authorized cause', 'Rason sa pagtanggal sa trabaho nga ginatugutan sang layi, pareho sang pagsira ukon pagpauntat sang iban nga gasto sang kompanya.'],
      ],
    },
  },
  war: {
    quickStart: 'Siyahan nga Bubuhaton Yana: Giya ha Tulo nga Lakang',
    glossary: 'Ano an karuyag sidngon hini nga mga pulong? (Simple nga Pagsaysay)',
    actions: ['Diin Siyahan Makadto', 'Ano nga mga Papeles an Dad-on', 'Ano an Isisiring ha Opisina'],
    optional: 'Abrihi an simple nga mga pagsaysay',
    guides: {
      medical: {
        destination: 'Kadto ha Medical Social Service desk',
        papers: ['Pinakabag-o nga baraydan o Statement of Account (SOA)', 'Clinical Abstract o sumaryo han sakit nga pinirmahan han doktor', 'Rekord han PhilHealth ngan balido nga ID han pasyente o representante'],
        script: '“Mahangyo unta kami hin bulig ha baraydan. Diin namon ipapasa an baraydan ngan sumaryo han sakit para masusi?”',
      },
      education: {
        destination: 'Kadto ha registrar o opisina han iskolarship ha eskwelahan',
        papers: ['ID han eskwelahan o pamatuod nga naka-enroll', 'Pinakabag-o nga grado o report card', 'Pamatuod han kita o sertipiko han barangay kon gin-aaro'],
        script: '“Magpapadayon ako ha pag-eskwela. Ano nga bulig ha matrikula o iskolarship an abrido para ha akon eskwelahan ngan kurso?”',
      },
      worker: {
        destination: 'Tikang ha sanga han SSS o Pag-IBIG, o ha opisyal nga portal para ha imo utang o pag-angkon hin benepisyo',
        papers: ['Balido nga ID ngan numero han SSS o Pag-IBIG', 'Rekord han hulog o tala han sweldo', 'Sertipiko medikal, rekord tikang ha amo, o detalye han utang sumala ha imo kahimtang'],
        script: '“Alayon susiha an akon mga hulog ngan sidnga ako kon ano nga benepisyo o utang an puydi ko andamon.”',
      },
    },
    glossaryTerms: {
      medical: [
        ['Running Bill / SOA', 'Lista han baraydan samtang aadto pa ha ospital, o kataposan nga lista antes umuli.'],
        ['Clinical Abstract', 'Halipot nga sumaryo han sakit, panambal, ngan plano ha pag-ataman nga pinirmahan han doktor.'],
        ['Guarantee Letter / GL', 'Surat nga nasiring nga mabulig an ahensya pagbayad ha ospital kon maaprubahan an hangyo.'],
        ['No Balance Billing / NBB', 'Patakaran nga mahimo sumakop han baraydan han kwalipikado nga pasyente. Pakiana ha Malasakit o social service desk kon sakop an iyo kaso.'],
        ['Barangay Indigency', 'Sertipiko tikang ha barangay mahitungod han kahimtang han pamilya. Pakiana kon kinahanglan ini.'],
      ],
      education: [
        ['SUC / LUC', 'Pampubliko nga unibersidad o kolehiyo nga ginpapadalagan han estado o lokal nga gobyerno.'],
        ['TES / TDP', 'Mga programa nga naghahatag hin bulig ha matrikula o pan-adlaw-adlaw nga gastos han pipira nga kwalipikado nga estudyante ha kolehiyo.'],
        ['Barangay Indigency', 'Sertipiko tikang ha barangay mahitungod han kahimtang han pamilya nga bangin aro-on ha aplikasyon.'],
        ['4Ps / Listahanan', 'Programa ngan lista nga ginagamit pagkilala han mga pamilya nga nanginginahanglan hin bulig.'],
      ],
      worker: [
        ['DOLE SEnA', 'Libre nga siyahan nga pag-istorya nga ginpapadali han DOLE basi masulbad an problema ha trabaho.'],
        ['SSS MSC', 'Han-ay han sweldo nga ginagamit han SSS ha pipira nga pagkwenta. Mahimo ini maiba ha aktuwal nga sweldo.'],
        ['ECC', 'Employees’ Compensation: benepisyo para ha kwalipikado nga sakit o kadaot nga may kalabotan ha trabaho.'],
        ['Panahon nga Basihan han SSS', 'Panahon nga ginagamit nga basihan han SSS antes han pagpanganak, pagkasakit, o iba pa nga pag-angkon hin benepisyo.'],
        ['Rason nga Gintutugot han Balaod', 'Rason han pagtanggal ha trabaho nga gintutugot han balaod, sugad han pagsara o pagmenos han gasto han kompanya.'],
      ],
    },
  },
  ilocano: {
    quickStart: 'Umuna a Aramiden Ita nga Aldaw: 1-2-3 a Giya',
    glossary: 'Ania ti kaipapanan dagitoy a balikas? (Nalaka a Pannakailawlawag)',
    actions: ['Sadino ti Umuna a Papanan', 'Dagiti Papel a Dalusen', 'Ania ti Ibagam iti Opisina'],
    optional: 'Luktan dagiti nalaka a pannakailawlawag',
    guides: {
      medical: {
        destination: 'Mapan iti Medical Social Service desk',
        papers: ['Kaudian a running bill wenno Statement of Account (SOA)', 'Clinical Abstract wenno medical summary a pinirmaan ti doktor', 'Rekord ti PhilHealth ken umiso nga ID ti pasyente wenno representante'],
        script: '“Agkiddawkami koma iti tulong para iti bayadan. Sadino ti pagipatulod ti bill ken medical summary tapno maamiris?”',
      },
      education: {
        destination: 'Mapan iti registrar wenno scholarship desk ti eskuelaan',
        papers: ['School ID wenno pammaneknek a naka-enroll', 'Kaudian a grado wenno report card', 'Pammaneknek ti kita wenno barangay indigency no kiddawen'],
        script: '“Agadalak pay. Ania a tuition help wenno scholarship ti silulukat para iti eskuelaan ken kurso ko?”',
      },
      worker: {
        destination: 'Rugian iti SSS wenno Pag-IBIG branch, wenno opisial a member portal para iti loan wenno claimmo',
        papers: ['Umiso nga ID ken numero ti SSS wenno Pag-IBIG', 'Rekord ti kontribusion wenno payslip', 'Medical certificate, rekord ti employer, wenno loan disclosure sigun iti kasasaadmo'],
        script: '“Pangngaasi a kitaen dagiti kontribusionko ken ibagam no ania a claim wenno loan ti mabalin ko a maisagana.”',
      },
    },
    glossaryTerms: {
      medical: [
        ['Running Bill / SOA', 'Listaan dagiti singir bayat nga adda iti ospital wenno maudi a statement sakbay ti panagawid.'],
        ['Clinical Abstract', 'Ababa a pakabuklan ti sakit, panagagas, ken plano a pinirmaan ti doktor.'],
        ['Guarantee Letter / GL', 'Surat a mangibaga a tumulong ti ahensia iti ospital no maaprobaran.'],
        ['No Balance Billing / NBB', 'Pagannurotan a mabalin a mangsukat iti bayadan dagiti kualipikado a pasyente. Damagen iti Malasakit wenno social service desk no sakop ti kasom.'],
        ['Barangay Indigency', 'Sertipiko manipud iti barangay maipapan iti kasasaad ti pamilya; damagen no kasapulan.'],
      ],
      education: [
        ['SUC / LUC', 'State university wenno lokal a pampubliko a unibersidad wenno kolehio.'],
        ['TES / TDP', 'Dagiti programa a mangted iti tulong-tuition wenno allowance kadagiti sumagmamano a kualipikado a estudyante.'],
        ['Barangay Indigency', 'Sertipiko manipud iti barangay maipapan iti kasasaad ti pamilya; mabalin a kiddawen iti aplikasion.'],
        ['4Ps / Listahanan', 'Dagiti listaan ti programa para iti sosial a tulong ken dagiti pamilya a kasapulan ti suporta.'],
      ],
      worker: [
        ['DOLE SEnA', 'Libre a damo a panagsasarita a tulongan ti DOLE tapno padasen a pasayaaten ti riribuk iti trabaho.'],
        ['SSS MSC', 'Salary bracket nga usaren ti SSS iti sumagmamano a kalkulo; mabalin a naiduma iti pudno a sueldo.'],
        ['ECC', 'Employees’ Compensation: benepisio para kadagiti kualipikado a sakit wenno dakes a napasamak gapu iti trabaho.'],
        ['Contingency semester', 'Panawen nga usaren ti SSS a kas batayan sakbay ti panaganak, sakit, wenno sabali a claim.'],
        ['Authorized cause', 'Rason ti panangikkat iti trabaho a bigbigenda ti linteg, kas panagsara wenno panangpabassit ti gastos ti kompania.'],
      ],
    },
  },
  en: {
    quickStart: 'What to Do Today: 1-2-3 Quick Guide',
    glossary: 'What do these words mean? (Plain explanations)',
    actions: ['Where to Go First', 'What Papers to Bring', 'What to Say at the Desk'],
    optional: 'Open plain explanations',
    guides: {
      medical: {
        destination: 'Start at the hospital Medical Social Service desk',
        papers: ['Latest running bill or Statement of Account (SOA)', 'Doctor-signed Clinical Abstract or medical summary', 'PhilHealth record and valid ID for the patient or representative'],
        script: '“We need help with the hospital bill. Where can we submit the bill and medical summary for assessment?”',
      },
      education: {
        destination: 'Start at the school registrar or scholarship desk',
        papers: ['School ID or proof of enrollment', 'Latest grades or report card', 'Proof of income or barangay indigency if requested'],
        script: '“I plan to continue studying. Which tuition help or scholarship is open for my school and course?”',
      },
      worker: {
        destination: 'Start at an SSS or Pag-IBIG branch, or the official member portal for your loan or claim',
        papers: ['Valid ID and SSS or Pag-IBIG number', 'Contribution record or payslip', 'Medical certificate, employer record, or loan disclosure for your situation'],
        script: '“Please check my contributions and tell me which claim or loan I can prepare.”',
      },
    },
    glossaryTerms: {
      medical: [
        ['Running Bill / SOA', 'A list of hospital charges during a stay, or the final statement before discharge.'],
        ['Clinical Abstract', 'A doctor-signed summary of the illness, treatment, and care plan.'],
        ['Guarantee Letter / GL', 'A letter saying an agency will help pay the hospital after it approves the request.'],
        ['No Balance Billing / NBB', 'A policy that may cover charges for eligible patients. Ask the Malasakit or social service desk whether your case qualifies.'],
        ['Barangay Indigency', 'A barangay certificate about a household’s circumstances; ask whether your application needs one.'],
      ],
      education: [
        ['SUC / LUC', 'A state university or a local public university or college.'],
        ['TES / TDP', 'Programs that provide education aid or an allowance to some eligible college students.'],
        ['Barangay Indigency', 'A barangay certificate about a household’s circumstances; an application may ask for one.'],
        ['4Ps / Listahanan', 'Social assistance program and registry records used to identify families for support.'],
      ],
      worker: [
        ['DOLE SEnA', 'A free first conversation facilitated by DOLE to try to settle a workplace concern.'],
        ['SSS MSC', 'A salary bracket SSS uses for some calculations; it may differ from actual pay.'],
        ['ECC', 'Employees’ Compensation: benefits for qualifying work-related illness or injury.'],
        ['Contingency semester', 'A period SSS uses as a reference before childbirth, illness, or another claim.'],
        ['Authorized cause', 'A legally recognized reason for ending employment, such as closure or cost reduction.'],
      ],
    },
  },
};

const actionCopy: Record<Language, {
  privateDesk: string;
  malasakitDesk: string;
  atOrganization: string;
  nextTreatment: string;
  wageDesk: string;
  wagePapers: string[];
  wageScript: string;
  livelihoodDesk: string;
  livelihoodPapers: string[];
  livelihoodScript: string;
  loanDesk: string;
  pensionDesk: (agency: string) => string;
  pensionPapers: (agency: string) => string[];
  claimDesk: (agency: string) => string;
}> = {
  taglish: {
    privateDesk: 'Magsimula sa billing at social service desk',
    malasakitDesk: 'Magsimula sa Malasakit Center desk',
    atOrganization: 'sa',
    nextTreatment: ' at dalhin ang iskedyul ng susunod na gamutan',
    wageDesk: 'Magsimula sa pinakamalapit na DOLE SEnA desk',
    wagePapers: ['Petsa ng trabaho at detalye ng employer', 'Payslip, time record, o kontrata', 'Nakasulat na listahan ng hindi nabayarang sahod o final pay'],
    wageScript: 'Hindi pa po bayad ang sahod o final pay ko. Paano po magsimula sa libreng SEnA?',
    livelihoodDesk: 'Magsimula sa Public Employment Service Office (PESO) o DOLE field office sa lugar mo',
    livelihoodPapers: ['Valid ID', 'Maikling plano sa kabuhayan o negosyo', 'Tantiyang gastos o presyo ng kailangang gamit kung mayroon'],
    livelihoodScript: 'Anong tulong pangkabuhayan ang mayroon dito, at ano ang ihahanda ko para mag-apply?',
    loanDesk: 'Itanong sa SSS, GSIS, o Pag-IBIG kung aling loan ang tugma sa record mo',
    pensionDesk: (agency) => `Itanong sa ${agency} ang pension record at sa Pag-IBIG ang MP2 savings`,
    pensionPapers: (agency) => ['Valid ID', `Rekord ng hulog sa ${agency}`, 'Detalye ng Pag-IBIG MP2 account o passbook kung mayroon'],
    claimDesk: (agency) => `Itanong sa ${agency} ang tungkol sa claim at mga rekord na kailangan`,
  },
  cebuano: {
    privateDesk: 'Sugdi sa billing ug social service desk',
    malasakitDesk: 'Sugdi sa Malasakit Center desk',
    atOrganization: 'sa',
    nextTreatment: ' ug dad-a ang iskedyul sa sunod nga pagtambal',
    wageDesk: 'Sugdi sa labing duol nga DOLE SEnA desk',
    wagePapers: ['Mga petsa sa trabaho ug ngalan sa employer', 'Payslip, time record, o kontrata', 'Lista sa wala mabayri nga sweldo o final pay'],
    wageScript: 'Wala pa nabayri ang akong sweldo o final pay. Unsaon nako pagsugod sa libre nga SEnA?',
    livelihoodDesk: 'Sugdi sa inyong Public Employment Service Office (PESO) o DOLE field office',
    livelihoodPapers: ['Balidong ID', 'Mubo nga plano sa panginabuhian o negosyo', 'Gibanabanang gasto o presyo sa mga gamit, kon anaa'],
    livelihoodScript: 'Unsang tabang sa panginabuhian ang anaa dinhi, ug unsay akong andamon sa pag-apply?',
    loanDesk: 'Pangutana sa SSS, GSIS, o Pag-IBIG kon unsang loan ang angay sa imong rekord',
    pensionDesk: (agency) => `Pangutana sa ${agency} bahin sa imong rekord sa pensiyon ug sa Pag-IBIG bahin sa tinigom sa MP2`,
    pensionPapers: (agency) => ['Balidong ID', `Rekord sa hulog sa ${agency}`, 'Detalye sa Pag-IBIG MP2 account o passbook, kon anaa'],
    claimDesk: (agency) => `Pangutana sa ${agency} bahin sa claim ug mga rekord nga gikinahanglan`,
  },
  hil: {
    privateDesk: 'Sugdi sa billing kag social service desk',
    malasakitDesk: 'Sugdi sa Malasakit Center desk',
    atOrganization: 'sa',
    nextTreatment: ' kag dal-a ang iskedyul sang masunod nga pagbulong',
    wageDesk: 'Sugdi sa pinakamalapit nga DOLE SEnA desk',
    wagePapers: ['Mga petsa sang pagtrabaho kag detalye sang amo', 'Payslip, rekord sang oras ukon kontrata', 'Sinulat nga listahan sang wala mabayri nga sweldo ukon final pay'],
    wageScript: 'Wala pa nabayri ang akon sweldo ukon final pay. Paano ako makasugod sang libre nga SEnA?',
    livelihoodDesk: 'Sugdi sa lokal nga Public Employment Service Office (PESO) ukon DOLE field office',
    livelihoodPapers: ['Balido nga ID', 'Malip-ot nga plano sa pangabuhian ukon negosyo', 'Ginabanta nga gasto ukon presyo sang mga kinahanglan nga gamit, kon may ara'],
    livelihoodScript: 'Ano nga bulig sa pangabuhian ang ara diri kag ano ang preparahon ko para makaaplay?',
    loanDesk: 'Mamangkot sa SSS, GSIS ukon Pag-IBIG kon ano nga loan ang nagaigo sa imo rekord',
    pensionDesk: (agency) => `Mamangkot sa ${agency} parte sa imo rekord sang pensyon kag sa Pag-IBIG parte sa MP2 nga tinipigan`,
    pensionPapers: (agency) => ['Balido nga ID', `Rekord sang hulog sa ${agency}`, 'Detalye sang Pag-IBIG MP2 account ukon passbook, kon may ara'],
    claimDesk: (agency) => `Mamangkot sa ${agency} parte sa claim kag sa mga rekord nga kinahanglan`,
  },
  war: {
    privateDesk: 'Tikang ha billing ngan social service desk',
    malasakitDesk: 'Tikang ha Malasakit Center desk',
    atOrganization: 'sa',
    nextTreatment: ' ngan dad-a an eskedyul han masunod nga panambal',
    wageDesk: 'Tikang ha pinakahirani nga DOLE Single Entry Assistance (SEnA) desk',
    wagePapers: ['Mga petsa han pagtrabaho ngan detalye han amo', 'Tala han sweldo, rekord han oras, o kontrata', 'Sinurat nga lista han waray pa mabayri nga sweldo o kataposan nga bayad'],
    wageScript: 'Waray pa mabayri an akon sweldo o kataposan nga bayad. Paonan-o ako makakatikang hin libre nga hangyo ha SEnA?',
    livelihoodDesk: 'Tikang ha lokal nga Public Employment Service Office (PESO) o opisina han DOLE',
    livelihoodPapers: ['Balido nga ID', 'Halipot nga plano ha panginabuhi o negosyo', 'Banabana han gastos o presyo han mga kinahanglan nga gamit, kon may-ada'],
    livelihoodScript: 'Ano nga bulig ha panginabuhi an aadi ngan ano an akon aandamon para makaaplay?',
    loanDesk: 'Pakiana ha SSS, GSIS o Pag-IBIG kon ano nga utang an angay ha imo rekord',
    pensionDesk: (agency) => `Pakiana ha ${agency} mahitungod han imo rekord han pensyon ngan ha Pag-IBIG mahitungod han tinigom ha MP2`,
    pensionPapers: (agency) => ['Balido nga ID', `Rekord han hulog ha ${agency}`, 'Detalye han Pag-IBIG MP2 account o passbook, kon may-ada'],
    claimDesk: (agency) => `Pakiana ha ${agency} mahitungod han pag-angkon hin benepisyo ngan han mga kinahanglan nga rekord`,
  },
  ilocano: {
    privateDesk: 'Rugian iti billing ken social service desk',
    malasakitDesk: 'Rugian iti Malasakit Center desk',
    atOrganization: 'iti',
    nextTreatment: ' ken dalusen ti sumaruno a iskedyul ti panagagas',
    wageDesk: 'Rugian iti asideg a DOLE SEnA desk',
    wagePapers: ['Petsa ti panagtrabaho ken nagan ti employer', 'Payslip, time record, wenno kontrata', 'Listaan ti saan a nabayadan a sueldo wenno final pay'],
    wageScript: 'Saan pay a nabayadan ti sueldo wenno final pay ko. Kasano ti panagrugi iti libre a SEnA?',
    livelihoodDesk: 'Rugian iti Public Employment Service Office (PESO) wenno DOLE field office iti lugarmo',
    livelihoodPapers: ['Umiso nga ID', 'Ababa a plano ti pangbiag wenno negosyo', 'Pagarup a gastos wenno presyo dagiti kasapulan a gamit, no adda'],
    livelihoodScript: 'Ania a tulong iti pangbiag ti adda ditoy, ken ania ti isaganaak no ag-aplayak?',
    loanDesk: 'Damagem iti SSS, GSIS, wenno Pag-IBIG no ania a loan ti maiyataday iti rekordmo',
    pensionDesk: (agency) => `Damagen iti ${agency} maipapan iti rekord ti pensiyon ken iti Pag-IBIG maipapan iti MP2 savings`,
    pensionPapers: (agency) => ['Umiso nga ID', `Rekord ti kontribusion iti ${agency}`, 'Detalye ti Pag-IBIG MP2 account wenno passbook, no adda'],
    claimDesk: (agency) => `Damagem iti ${agency} maipapan iti claim ken dagiti kasapulan a rekord`,
  },
  en: {
    privateDesk: 'Start at the billing and social service desks',
    malasakitDesk: 'Start at the Malasakit Center desk',
    atOrganization: 'at',
    nextTreatment: ' and bring the next treatment schedule',
    wageDesk: 'Start at the nearest DOLE Single Entry Assistance (SEnA) desk',
    wagePapers: ['Employment dates and employer details', 'Payslips, time records, or contract', 'A written list of unpaid wages or final pay'],
    wageScript: 'My wages or final pay have not been paid. How can I start a free SEnA request?',
    livelihoodDesk: 'Start at your local Public Employment Service Office (PESO) or DOLE field office',
    livelihoodPapers: ['Valid ID', 'A short livelihood or business plan', 'Estimated costs or price quotes for needed tools, if available'],
    livelihoodScript: 'What livelihood help is available here, and what should I prepare to apply?',
    loanDesk: 'Ask SSS, GSIS, or Pag-IBIG which loan fits your membership record',
    pensionDesk: (agency) => `Ask ${agency} about your pension record and Pag-IBIG about MP2 savings`,
    pensionPapers: (agency) => ['Valid ID', `${agency} contribution record`, 'Pag-IBIG MP2 account details or passbook, if available'],
    claimDesk: (agency) => `Ask ${agency} about the claim and the records it needs`,
  },
};

interface QuickStartActionCardProps {
  pillar: Pillar;
  language: Language;
  scenario?: string;
  sector?: string;
  organizationName?: string;
  isPrivateHospital?: boolean;
  hasMalasakitCenter?: boolean;
}

export function QuickStartActionCard({ pillar, language, scenario, sector, organizationName, isPrivateHospital, hasMalasakitCenter }: QuickStartActionCardProps) {
  const text = copy[language];
  const actions = actionCopy[language];
  const guide = text.guides[pillar];
  let destination = guide.destination;
  let papers = guide.papers;
  let script = guide.script;
  if (pillar === 'medical') {
    if (isPrivateHospital) destination = actions.privateDesk;
    else if (hasMalasakitCenter) destination = actions.malasakitDesk;
    if (organizationName) destination += ` ${actions.atOrganization} ${organizationName}`;
    if (scenario === 'dialysis' || scenario === 'chemotherapy') destination += actions.nextTreatment;
  }
  if (pillar === 'education' && organizationName) destination += `: ${organizationName}`;
  if (pillar === 'worker' && scenario === 'wages') {
    destination = actions.wageDesk;
    papers = actions.wagePapers;
    script = actions.wageScript;
  }
  if (pillar === 'worker' && scenario === 'livelihood') {
    destination = actions.livelihoodDesk;
    papers = actions.livelihoodPapers;
    script = actions.livelihoodScript;
  }
  if (pillar === 'worker' && scenario === 'loans') destination = actions.loanDesk;
  if (pillar === 'worker' && scenario === 'pension_savings') {
    const agency = sector === 'government' ? 'GSIS' : 'SSS';
    destination = actions.pensionDesk(agency);
    papers = actions.pensionPapers(agency);
  }
  if (pillar === 'worker' && scenario !== 'wages' && scenario !== 'livelihood' && scenario !== 'loans' && scenario !== 'pension_savings') {
    const agency = sector === 'government' ? 'GSIS' : 'SSS';
    destination = actions.claimDesk(agency);
  }

  return <section aria-labelledby={`quick-start-${pillar}`} className="rounded-2xl border border-[#E2DFD6] border-l-4 border-l-blue-900 bg-[#F3F2EC] p-4 sm:p-5 space-y-4">
    <h2 id={`quick-start-${pillar}`} className="text-lg font-bold text-slate-900">{text.quickStart}</h2>
    <ol className="grid gap-3 md:grid-cols-3">
      {text.actions.map((action, index) => <li key={action} className="rounded-xl border border-[#E2DFD6] bg-white p-3 text-sm leading-relaxed">
        <h3 className="mb-1 font-bold text-slate-900">{index + 1}. {action}</h3>
        {index === 0 ? <p>{destination}</p> : index === 1 ? <ul className="list-disc space-y-1 pl-5">{papers.map(paper => <li key={paper}>{paper}</li>)}</ul> : <p>{script}</p>}
      </li>)}
    </ol>
  </section>;
}

export function PlainLanguageGlossaryCard({ pillar, language }: { pillar: Pillar; language: Language }) {
  const text = copy[language];
  return <details className="rounded-2xl border border-[#E2DFD6] bg-white">
    <summary className="min-h-[44px] cursor-pointer p-4 font-semibold text-slate-900 focus-ring">{text.glossary}</summary>
    <dl className="grid gap-3 border-t border-[#E2DFD6] p-4 sm:grid-cols-2">
      {text.glossaryTerms[pillar].map(([term, meaning]) => <div key={term} className="text-sm leading-relaxed">
        <dt className="font-bold text-slate-900">{term}</dt>
        <dd className="mt-1 text-slate-700">{meaning}</dd>
      </div>)}
    </dl>
  </details>;
}
