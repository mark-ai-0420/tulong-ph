import test from 'node:test';
import assert from 'node:assert/strict';
import { PH_LOCATIONS, QUICK_LOCATIONS, REGIONAL_WAGE_INFO, getCities, getBarangays, getProvince, getRegionalWageInfo, normalizeBarangay, resolveLocationMetadata } from '../src/lib/data/phLocations.ts';

test('nationwide offline hierarchy covers 82 provinces, NCR and all barangays in snapshot', () => {
  assert.equal(PH_LOCATIONS.length, 84, '82 provinces plus NCR and the BARMM Special Geographic Area');
  assert.equal(new Set(PH_LOCATIONS.map(p => p.name)).size, 84);
  assert.equal(PH_LOCATIONS.reduce((sum, p) => sum + p.cities.reduce((count, c) => count + c.barangays.length, 0), 0), 42011);
  for (const province of PH_LOCATIONS) {
    assert.ok(province.cities.length > 0, province.name);
    assert.equal(new Set(province.cities.map(c => c.name)).size, province.cities.length, province.name);
    for (const city of province.cities) assert.ok(city.barangays.length > 0, `${province.name}/${city.name}`);
  }
  for (const name of ['Cavite', 'Laguna', 'Batangas', 'Rizal', 'Quezon', 'Bulacan', 'Pampanga', 'Cebu', 'Davao del Sur', 'Iloilo', 'Benguet', 'Maguindanao del Norte', 'Maguindanao del Sur']) assert.ok(getProvince(name), name);
  assert.equal(getCities('NCR').length, 17);
  assert.ok(getBarangays('Metro Manila', 'Manila').length > 800, 'Manila districts flattened into city barangay options');
});

test('Cavite has every city/municipality and Indang has all 36 official barangays', () => {
  assert.deepEqual(getCities('Cavite').sort(), ['Alfonso', 'Amadeo', 'Bacoor', 'Carmona', 'Cavite City', 'Dasmariñas', 'General Emilio Aguinaldo', 'General Mariano Alvarez', 'General Trias', 'Imus', 'Indang', 'Kawit', 'Magallanes', 'Maragondon', 'Mendez', 'Naic', 'Noveleta', 'Rosario', 'Silang', 'Tagaytay', 'Tanza', 'Ternate', 'Trece Martires City'].sort());
  assert.deepEqual(getBarangays('Cavite', 'Indang').slice().sort(), ['Agus-us', 'Alulod', 'Banaba Cerca', 'Banaba Lejos', 'Bancod', 'Buna Cerca', 'Buna Lejos I', 'Buna Lejos II', 'Calumpang Cerca', 'Calumpang Lejos I', 'Carasuchi', 'Daine I', 'Daine II', 'Guyam Malaki', 'Guyam Munti', 'Harasan', 'Kayquit I', 'Kayquit II', 'Kayquit III', 'Kaytambog', 'Kaytapos', 'Limbon', 'Lumampong Balagbag', 'Lumampong Halayhay', 'Mahabangkahoy Cerca', 'Mahabangkahoy Lejos', 'Mataas na Lupa', 'Barangay 1', 'Barangay 2', 'Barangay 3', 'Barangay 4', 'Pulo', 'Tambo Balagbag', 'Tambo Ilaya', 'Tambo Kulit', 'Tambo Malaki'].sort());
  assert.equal(normalizeBarangay('Cavite', 'Indang', 'Daine 1'), 'Daine I');
  assert.equal(normalizeBarangay('Cavite', 'Indang', 'daine 2'), 'Daine II');
  assert.equal(normalizeBarangay('Cavite', 'Indang', 'Agus-os'), 'Agus-us');
  assert.equal(normalizeBarangay('Cavite', 'Indang', 'Poblacion 4'), 'Barangay 4');
  assert.equal(normalizeBarangay('Cavite', 'Indang', 'Mataas na Lupa (Checkpoint)'), 'Mataas na Lupa');
});

test('location tiers and statutory wage defaults use the applicable regional order', () => {
  // Regional planning lower-bound defaults returned by resolveLocationMetadata(province, city)
  for (const [province, city, tier, wage] of [
    ['NCR', 'Quezon City', 'NCR', 755], ['Metro Manila (NCR)', 'Maynila', 'NCR', 755],
    ['Cavite', 'Indang', 'other', 550], ['Laguna', 'Calamba', 'other', 550],
    ['Albay', 'Legazpi City', 'other', 480],
    ['Pampanga', 'Angeles', 'HUC', 560], ['Bulacan', 'Malolos', 'other', 560],
    ['Cebu', 'Cebu City', 'HUC', 542], ['Cebu', 'Bantayan', 'other', 542],
    ['Negros Occidental', 'Bacolod City', 'HUC', 565], ['Negros Oriental', 'Dumaguete City', 'other', 542],
    ['Siquijor', 'Siquijor', 'other', 542], ['Davao del Sur', 'Davao City', 'HUC', 540],
    ['Davao del Norte', 'Tagum', 'other', 540], ['Sultan Kudarat', 'Tacurong City', 'other', 476],
    ['Maguindanao del Norte', 'Cotabato City', 'other', 436],
    ['Benguet', 'Baguio', 'HUC', 505],
    ['Iloilo', 'Iloilo City', 'HUC', 565], ['Custom province', 'Custom city', 'other', 0],
  ]) {
    const metadata = resolveLocationMetadata(province, city);
    assert.equal(metadata.locationTier, tier, `${province}/${city} tier`);
    assert.equal(metadata.regionalDailyWage, wage, `${province}/${city} regional planning default`);
    assert.equal(metadata.wageInfo?.minimumNonAgricultureDailyWage ?? null, wage || null, `${province}/${city} wage info`);
  }

  const expectedRegions = [
    'National Capital Region (NCR)',
    'Cordillera Administrative Region (CAR)',
    'Region I (Ilocos Region)',
    'Region II (Cagayan Valley)',
    'Region III (Central Luzon)',
    'Region IV-A (CALABARZON)',
    'MIMAROPA Region',
    'Region V (Bicol Region)',
    'Region VI (Western Visayas)',
    'Negros Island Region (NIR)',
    'Region VII (Central Visayas)',
    'Region VIII (Eastern Visayas)',
    'Region IX (Zamboanga Peninsula)',
    'Region X (Northern Mindanao)',
    'Region XI (Davao Region)',
    'Region XII (SOCCSKSARGEN)',
    'Region XIII (Caraga)',
    'Bangsamoro Autonomous Region in Muslim Mindanao (BARMM)',
  ];
  assert.deepEqual(
    REGIONAL_WAGE_INFO.map(info => info.region),
    expectedRegions,
    'exact 18 expected regions (17 wage board regions plus NIR)',
  );

  const nullWageRows = REGIONAL_WAGE_INFO.filter(info => info.minimumNonAgricultureDailyWage === null);
  assert.equal(nullWageRows.length, 1, 'NIR is the sole row without a separate minimum wage');
  const nir = nullWageRows[0];
  assert.equal(nir.region, 'Negros Island Region (NIR)');
  assert.equal(nir.maximumNonAgricultureDailyWage, null);
  assert.equal(nir.effectiveDate, null);
  assert.match(nir.note ?? '', /Negros Occidental remains covered by Wage Order No\. VI \(WESTERN VISAYAS\)-30/);
  assert.match(nir.note ?? '', /Negros Oriental and Siquijor remain covered by Wage Order No\. ROVII-27/);
  assert.ok(!nir.note?.includes('being constituted'));

  const nonNirRows = REGIONAL_WAGE_INFO.filter(info => info !== nir);
  assert.equal(nonNirRows.length, 17);
  for (const info of nonNirRows) {
    assert.match(info.effectiveDate ?? '', /^\d{4}-\d{2}-\d{2}$/, `${info.region} ISO effectiveDate`);
    assert.equal(typeof info.minimumNonAgricultureDailyWage, 'number', `${info.region} min wage`);
    assert.equal(typeof info.maximumNonAgricultureDailyWage, 'number', `${info.region} max wage`);
    assert.ok(
      info.minimumNonAgricultureDailyWage <= info.maximumNonAgricultureDailyWage,
      `${info.region} ordered wage range`,
    );
    assert.ok(info.sourceUrl.startsWith('https://'), `${info.region} HTTPS sourceUrl`);
  }

  for (const [region, wageOrder, effectiveDate, min, max] of [
    ['Region IV-A (CALABARZON)', 'IVA (CALABARZON)-23', '2026-10-26', 550, 645],
    ['Region V (Bicol Region)', 'RBV-23', '2026-12-01', 480, 480],
    ['Region VI (Western Visayas)', 'VI (WESTERN VISAYAS)-30', '2026-11-20', 565, 590],
    ['Region XII (SOCCSKSARGEN)', 'XII (SOCCSKSARGEN)-26', '2026-11-22', 476, 476],
    ['Bangsamoro Autonomous Region in Muslim Mindanao (BARMM)', 'BARMM-05', '2026-12-01', 436, 461],
  ]) {
    const row = REGIONAL_WAGE_INFO.find(info => info.region === region);
    assert.ok(row, `row for ${region}`);
    assert.equal(row.wageOrder, wageOrder, `${region} wageOrder`);
    assert.equal(row.effectiveDate, effectiveDate, `${region} effectiveDate`);
    assert.equal(row.minimumNonAgricultureDailyWage, min, `${region} min`);
    assert.equal(row.maximumNonAgricultureDailyWage, max, `${region} max`);
  }

  const calabarzon = REGIONAL_WAGE_INFO.find(info => info.region === 'Region IV-A (CALABARZON)');
  assert.match(
    calabarzon?.note ?? '',
    /Extended Metropolitan Area, listed component cities \(including Calamba and General Trias\), and Rosario, Cavite are ₱645/,
  );
  assert.match(calabarzon?.note ?? '', /other listed 1st-class municipalities \(including Indang\) are ₱590/);
  assert.match(calabarzon?.note ?? '', /listed 2nd- to 5th-class municipalities are ₱550/);

  const region6 = REGIONAL_WAGE_INFO.find(info => info.region === 'Region VI (Western Visayas)');
  assert.match(region6?.note ?? '', /₱565 applies to non-agriculture establishments employing 10 workers or less/);
  assert.match(region6?.note ?? '', /₱590 applies to those employing more than 10 workers/);
  assert.match(region6?.note ?? '', /Continues to apply to Negros Occidental including Bacolod City/);

  const barmm = REGIONAL_WAGE_INFO.find(info => info.region === 'Bangsamoro Autonomous Region in Muslim Mindanao (BARMM)');
  assert.match(barmm?.note ?? '', /₱461 applies to non-agriculture in Cotabato City, Lamitan City, and Marawi City/);
  assert.match(barmm?.note ?? '', /₱436 applies to non-agriculture in the remaining BARMM provinces and SGA/);

  const region1 = REGIONAL_WAGE_INFO.find(info => info.region === 'Region I (Ilocos Region)');
  assert.equal(region1?.wageOrder, 'RB 1-24');
  assert.match(region1?.note ?? '', /₱480 applies to non-agriculture establishments with fewer than 10 employees/);
  assert.match(region1?.note ?? '', /₱505 applies to those with 10 or more/);
  assert.match(region1?.note ?? '', /I \(ILOCOS REGION\)-25 takes effect on 14 December 2026 \(₱505 for fewer than 10 employees, ₱545 for 10 or more/);

  const region2 = REGIONAL_WAGE_INFO.find(info => info.region === 'Region II (Cagayan Valley)');
  assert.equal(region2?.wageOrder, 'RTWPB 2-24');
  assert.match(region2?.note ?? '', /RTWPB II \(CAGAYAN VALLEY\)-25 takes effect on 16 December 2026 \(₱520 in municipalities and ₱530 in Tuguegarao, Cauayan, Ilagan, and Santiago cities/);

  const region12 = REGIONAL_WAGE_INFO.find(info => info.region === 'Region XII (SOCCSKSARGEN)');
  assert.match(region12?.note ?? '', /first tranche effective 22 November 2026; the second tranche \(\+₱25 to ₱501\) takes effect on 1 January 2027/);

  assert.equal(getRegionalWageInfo('NIR', 'Negros Occidental')?.wageOrder, 'VI (WESTERN VISAYAS)-30');
  assert.equal(getRegionalWageInfo('NIR', 'Negros Occidental')?.minimumNonAgricultureDailyWage, 565);
  assert.equal(getRegionalWageInfo('NIR', 'Negros Oriental')?.wageOrder, 'ROVII-27');
  assert.equal(getRegionalWageInfo('NIR', 'Siquijor')?.wageOrder, 'ROVII-27');
  assert.equal(getRegionalWageInfo('NCR')?.wageOrder, 'NCR-28');
  assert.equal(getRegionalWageInfo('MIMAROPA')?.wageOrder, 'RB-MIMAROPA-13');
  assert.equal(REGIONAL_WAGE_INFO.find(info => info.wageOrder === 'NCR-28')?.minimumNonAgricultureDailyWage, 755);
  assert.equal(REGIONAL_WAGE_INFO.find(info => info.wageOrder === 'RBIII-26')?.minimumNonAgricultureDailyWage, 560);
  assert.equal(REGIONAL_WAGE_INFO.find(info => info.wageOrder === 'RBIII-26')?.maximumNonAgricultureDailyWage, 600);
  assert.equal(REGIONAL_WAGE_INFO.find(info => info.wageOrder === 'ROVII-27')?.maximumNonAgricultureDailyWage, 582);
  assert.deepEqual(getCities('Custom province'), []);
  assert.deepEqual(getBarangays('Cavite', 'Custom city'), []);
  assert.deepEqual(getBarangays('Laguna', 'Indang'), [], 'No child list from another province');
  assert.equal(normalizeBarangay('Custom province', 'Custom city', 'Custom barangay'), 'Custom barangay');
  for (const preset of QUICK_LOCATIONS) {
    assert.ok(getCities(preset.province).length, preset.label);
    assert.ok(getBarangays(preset.province, preset.cityMunicipality).length, preset.label);
    if (preset.barangay) assert.ok(getBarangays(preset.province, preset.cityMunicipality).includes(preset.barangay));
  }
});
