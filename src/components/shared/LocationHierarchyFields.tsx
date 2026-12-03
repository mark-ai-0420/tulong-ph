'use client';

import { civicInput, civicLabel } from './civicStyles';
import type { Language } from '@/lib/i18n';
import { PH_LOCATIONS, getCities, getBarangays, normalizeBarangay, resolveLocationMetadata } from '@/lib/data/phLocations';
import type { LocationSelection } from '@/lib/data/phLocations';
export type { LocationSelection } from '@/lib/data/phLocations';

const copy: Record<Language, { province: string; city: string; cityPrompt: string; barangayPrompt: string; location: string; hint: string; wageHint: string; wageReference: string; wageRates: string; wagePrefill: string; effectiveDate: string; wageLink: string; rangeTo: string }> = {
  taglish: {
    province: '1. Probinsya / Rehiyon',
    city: '2. Lungsod / Bayan',
    cityPrompt: 'Piliin o i-type ang lungsod / bayan',
    barangayPrompt: 'Piliin o i-type ang barangay',
    location: 'Lokasyon',
    hint: 'Piliin mula sa listahan o i-type ang tamang address. Kapag binago ang probinsya o lungsod, piliin muli ang mga kasunod.',
    wageHint: 'Iba ang rate para sa agriculture at maliit na retail/service establishment. Maaari mong palitan ito at kumpirmahin ang tamang lokal na kategorya.',
    wageReference: 'Opisyal na batayan ng sahod sa rehiyon',
    wageRates: 'Arawang sahod sa labas ng agrikultura',
    wagePrefill: 'Ang mas mababang rate sa rehiyon ang awtomatikong inilalagay.',
    effectiveDate: 'Petsa ng bisa',
    wageLink: 'Tingnan ang opisyal na rates ng NWPC',
    rangeTo: 'hanggang',
  },
  cebuano: {
    province: '1. Probinsya / Rehiyon',
    city: '2. Dakbayan / Munisipyo',
    cityPrompt: 'Pilia o i-type ang dakbayan / munisipyo',
    barangayPrompt: 'Pilia o i-type ang barangay',
    location: 'Lokasyon',
    hint: 'Pilia sa lista o i-type ang hustong adres. Kon usbon ang probinsya o dakbayan, pilia pag-usab ang mga sunod nga kahon.',
    wageHint: 'Lahi ang suhol sa agrikultura ug gagmay nga tindahan o negosyo sa serbisyo. Mahimo nimo kining usbon ug kumpirmahon ang hustong lokal nga kategorya.',
    wageReference: 'Opisyal nga basihan sa suhol sa rehiyon',
    wageRates: 'Adlawang suhol gawas sa agrikultura',
    wagePrefill: 'Ang mas ubos nga suhol sa rehiyon ang awtomatikong isulod.',
    effectiveDate: 'Petsa sa pagsugod',
    wageLink: 'Tan-awa ang opisyal nga suhol sa NWPC',
    rangeTo: 'hangtod',
  },
  hil: {
    province: '1. Probinsya / Rehiyon',
    city: '2. Syudad / Munisipyo',
    cityPrompt: 'Pilia ukon i-type ang syudad / munisipyo',
    barangayPrompt: 'Pilia ukon i-type ang barangay',
    location: 'Lokasyon',
    hint: 'Pilia sa listahan ukon i-type ang husto nga adres. Kon ilisan ang probinsya ukon syudad, pilia liwat ang mga masunod nga kahon.',
    wageHint: 'Lain ang suhol sa agrikultura kag sa magagmay nga balaligyaan ukon negosyo sang serbisyo. Mahimo mo ini ilisan kag kumpirmahon ang nagakaigo nga lokal nga kategorya.',
    wageReference: 'Opisyal nga basihan sang suhol sa rehiyon',
    wageRates: 'Adlaw-adlaw nga suhol sa guwa sang agrikultura',
    wagePrefill: 'Ang mas manubo nga suhol sa rehiyon ang awtomatiko nga ginasulod.',
    effectiveDate: 'Petsa sang pagsugod',
    wageLink: 'Tan-awa ang opisyal nga suhol sang NWPC',
    rangeTo: 'hasta',
  },
  war: {
    province: '1. Probinsya / Rehiyon',
    city: '2. Syudad / Munisipyo',
    cityPrompt: 'Pilia o isurat an syudad / munisipyo',
    barangayPrompt: 'Pilia o isurat an barangay',
    location: 'Lokasyon',
    hint: 'Pilia ha lista o isurat an husto nga adres. Kon babag-uhon an probinsya o syudad, pagpili utro ha masunod nga mga kahon.',
    wageHint: 'Iba an sweldo ha agrikultura ngan ha gudtiay nga tindahan o negosyo hin serbisyo. Mahimo mo bag-uhon ini ngan kompirmahon an angay nga lokal nga kategorya.',
    wageReference: 'Opisyal nga basihan han sweldo ha rehiyon',
    wageRates: 'Adlaw-adlaw nga sweldo ha gawas han agrikultura',
    wagePrefill: 'Awtomatikong iginbubutang an mas hamubo nga sweldo ha rehiyon.',
    effectiveDate: 'Petsa han pagtikang',
    wageLink: 'Kitaa an opisyal nga sweldo tikang ha NWPC',
    rangeTo: 'tubtob',
  },
  ilocano: {
    province: '1. Probinsia / Rehion',
    city: '2. Siudad / Munisipalidad',
    cityPrompt: 'Pilien wenno i-type ti siudad / munisipalidad',
    barangayPrompt: 'Pilien wenno i-type ti barangay',
    location: 'Lokasion',
    hint: 'Pilien iti listaan wenno i-type ti umiso nga adres. No baliwam ti probinsia wenno siudad, pilien manen dagiti sumaruno a kahon.',
    wageHint: 'Nagduma ti suweldo iti agrikultura ken kadagiti babassit a pagtagilakoan wenno negosyo ti serbisio. Mabalinmo a baliwan ti gatad ken pammatalgedan ti umiso a lokal a kategoria.',
    wageReference: 'Opisial a pagbasaran ti suweldo iti rehion',
    wageRates: 'Inaldaw a suweldo iti ruar ti agrikultura',
    wagePrefill: 'Ti nababbaba a suweldo iti rehion ti automatiko a maikabil.',
    effectiveDate: 'Petsa ti panagrugi',
    wageLink: 'Kitaen ti opisial a suweldo ti NWPC',
    rangeTo: 'agingga iti',
  },
  en: {
    province: '1. Province / Region',
    city: '2. City / Municipality',
    cityPrompt: 'Select or type city / municipality',
    barangayPrompt: 'Select or type barangay',
    location: 'Location',
    hint: 'Choose from the list or type your address. After changing province or city, choose the remaining fields again.',
    wageHint: 'Agriculture and small retail/service establishments use different rates. You can edit the amount and confirm the correct local category.',
    wageReference: 'Official regional wage reference',
    wageRates: 'Non-agriculture daily rates',
    wagePrefill: 'Auto-filled value uses the lower regional rate.',
    effectiveDate: 'Effective date',
    wageLink: 'View official NWPC rates',
    rangeTo: 'to',
  },
};

interface Props {
  idPrefix: string;
  value: { province?: string; cityMunicipality?: string; barangay?: string };
  onChange: (value: LocationSelection, updateMetadata: boolean) => void;
  language?: Language;
  cityId?: string;
  showWageReference?: boolean;
}

export function LocationHierarchyFields({ idPrefix, value, onChange, language = 'taglish', cityId, showWageReference = false }: Props) {
  const province = value.province ?? '';
  const cityMunicipality = value.cityMunicipality ?? '';
  const barangay = value.barangay ?? '';
  const hintId = `${idPrefix}-location-hint`;
  const wageInfo = resolveLocationMetadata(province, cityMunicipality).wageInfo;
  const wageRange = wageInfo?.minimumNonAgricultureDailyWage === wageInfo?.maximumNonAgricultureDailyWage
    ? `₱${wageInfo?.minimumNonAgricultureDailyWage ?? 0}`
    : `₱${wageInfo?.minimumNonAgricultureDailyWage ?? 0} ${copy[language].rangeTo} ₱${wageInfo?.maximumNonAgricultureDailyWage ?? 0}`;
  function emit(next: { province: string; cityMunicipality: string; barangay: string }, updateMetadata = true) {
    onChange({ ...next, ...resolveLocationMetadata(next.province, next.cityMunicipality) }, updateMetadata);
  }
  const fields = [
    { id: `${idPrefix}-province`, name: 'province', label: copy[language].province, value: province, options: PH_LOCATIONS.map(place => place.name), placeholder: 'Cavite / Metro Manila', change: (text: string) => emit({ province: text, cityMunicipality: '', barangay: '' }) },
    { id: cityId ?? `${idPrefix}-city`, name: 'cityMunicipality', label: copy[language].city, value: cityMunicipality, options: getCities(province), placeholder: copy[language].cityPrompt, change: (text: string) => emit({ province, cityMunicipality: text, barangay: '' }) },
    { id: `${idPrefix}-barangay`, name: 'barangay', label: '3. Barangay', value: barangay, options: getBarangays(province, cityMunicipality), placeholder: copy[language].barangayPrompt, change: (text: string) => emit({ province, cityMunicipality, barangay: normalizeBarangay(province, cityMunicipality, text) }, false) },
  ];
  return <fieldset className="min-w-0 rounded-2xl border border-[#E2DFD6] bg-white p-4 sm:p-6 space-y-4">
    <legend className="px-2 font-bold text-slate-900">{copy[language].location}</legend>
    <div className="grid gap-4 sm:grid-cols-3">{fields.map(field => <div key={field.id} className="min-w-0">
      <label htmlFor={field.id} className={civicLabel}>{field.label}</label>
      <input id={field.id} name={field.name} type="text" autoComplete="off" list={`${field.id}-options`} aria-describedby={hintId} value={field.value} placeholder={field.placeholder} onChange={event => field.change(event.target.value)} className={civicInput} />
      <datalist id={`${field.id}-options`}>{field.options.map(option => <option key={option} value={option} />)}</datalist>
    </div>)}</div>
    <p id={hintId} className="text-xs leading-relaxed text-slate-600">{copy[language].hint}</p>
    {showWageReference && wageInfo && <div className="min-w-0 rounded-xl border border-[#E2DFD6] border-l-4 border-l-blue-900 bg-[#F3F2EC] p-3 text-sm text-slate-800" aria-label={copy[language].wageReference}>
      <p className="font-bold">{wageInfo.minimumNonAgricultureDailyWage === null ? `NWPC: ${wageInfo.wageOrder}` : `NWPC Wage Order No. ${wageInfo.wageOrder}`}</p>
      {wageInfo.minimumNonAgricultureDailyWage !== null && <p className="mt-1">{copy[language].wageRates}: {wageRange}. {copy[language].wagePrefill}</p>}
      {wageInfo.effectiveDate && <p className="mt-1">{copy[language].effectiveDate}: {wageInfo.effectiveDate}</p>}
      {wageInfo.note && <p className="mt-1">{wageInfo.note}</p>}
      <p className="mt-1">{copy[language].wageHint}</p>
      <a className="mt-1 inline-flex min-h-[44px] items-center text-blue-900 underline focus-ring" href={wageInfo.sourceUrl} target="_blank" rel="noreferrer">{copy[language].wageLink}</a>
    </div>}
  </fieldset>;
}
