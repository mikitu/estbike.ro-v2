const { createHash, randomUUID } = require('node:crypto');
const { localDemoDatabaseEnabled } = require('../dist/core/config');
const { Database } = require('../dist/core/database');
const { writeAudit } = require('../dist/modules/audit/audit');
const { fitmentInput } = require('../dist/modules/compatibility/vehicle-fitment-contract');

// Configuration names represent existing demonstration vehicles with different installed equipment.
const yellow = 'demo-suzuki-vstrom-800de-v1';
const black = 'demo-suzuki-vstrom-800de-v2';
const white = 'demo-suzuki-vstrom-800de-v3';
const mountProduct = 'demo-crash-bars';
const mountSku = 'DEMO-VS800DE-SUPORT-PROIECTOARE';

function scenario(key, slug, verdict, notes, options = {}) {
  return { key, slug, verdict, notes, ...options };
}

const scenarios = [
  scenario('top-case-yellow', 'givi-trekker-outback-58l', 'conditional', 'Cufărul de 58 l se testează cu portbagajul de touring din această configurație.', {
    configurations: [yellow], conditions: 'Necesită placă Monokey și verificarea sarcinii admise a portbagajului.', evidence: 'Probă de blocare pe placa demonstrativă',
  }),
  scenario('top-case-black', 'givi-trekker-outback-58l', 'incompatible', 'Portbagajul din această configurație de test ține cufărul prea aproape de mânerul pasagerului.', {
    configurations: [black], evidence: 'Machetă de montaj · interferență la închidere',
  }),
  scenario('top-case-white', 'givi-trekker-outback-58l', 'unknown', 'Pe portbagajul alb de test lipsește marcajul plăcii de montaj.', {
    configurations: [white], evidence: 'Fișa furnizorului simulat indică Monokey', conflict: 'Inspecția simulată arată o placă aftermarket fără locașul posterior. Identifică placa și repetă proba.', pending: true,
  }),
  scenario('panniers', 'demo-set-cutii-laterale', 'conditional', 'Setul de cutii se potrivește profilului asimetric din scenariul de touring.', {
    oem: true, years: true, conditions: 'Folosește cadrul asimetric al setului și verifică distanța față de evacuare.', evidence: 'Schiță demonstrativă a cadrului lateral',
  }),
  scenario('windscreen-yellow', 'demo-parbriz-touring', 'compatible', 'Parbrizul are degajare la bracaj complet pe ghidonul standard din scenariu.', {
    oem: true, configurations: [yellow], evidence: 'Fișă demonstrativă de montaj la bracaj maxim',
  }),
  scenario('windscreen-black', 'demo-parbriz-touring', 'conditional', 'Înălțătoarele din configurația neagră schimbă traseul protecțiilor de mâini.', {
    oem: true, configurations: [black], conditions: 'Probează poziția inferioară și confirmă degajarea pe ambele părți.', evidence: 'Șablon demonstrativ pentru ghidon înălțat', pending: true,
  }),
  scenario('windscreen-white', 'demo-parbriz-touring', 'unknown', 'Poziția suportului de navigație din configurația albă trebuie măsurată.', {
    oem: true, configurations: [white], evidence: 'Manualul simulat permite suportul standard', conflict: 'Proba simulată pe suportul de navigație opțional indică interferență. Verifică varianta suportului.', pending: true,
  }),
  scenario('skid-plate', 'demo-scut-motor', 'compatible', 'Scutul de demonstrație păstrează accesul la bușon pe motorul cu evacuare standard.', {
    oem: true, years: true, evidence: 'Desen demonstrativ pentru punctele de prindere 2024',
  }),
  scenario('crash-bar', mountProduct, 'compatible', 'Barele de protecție folosesc prinderile frontale existente în simulare.', {
    oem: true, evidence: 'Schemă demonstrativă a montajului frontal',
  }),
  scenario('comfort-seat-standard', 'demo-sa-confort', 'compatible', 'Sistemul de închidere este comun celor două configurații cu suport standard în scenariu.', {
    oem: true, configurations: [yellow, white], evidence: 'Schiță demonstrativă a bazei șeii',
  }),
  scenario('comfort-seat-black', 'demo-sa-confort', 'conditional', 'Kitul de coborâre simulat modifică spațiul sub șa.', {
    oem: true, configurations: [black], conditions: 'Recuperează suportul standard înainte de proba de închidere.', evidence: 'Simulare de montaj cu kitul de coborâre', pending: true,
  }),
  scenario('driving-light-black', 'rigid-sr-series-20', 'conditional', 'Proiectorul se evaluează pe traversa barelor de protecție ale configurației negre.', {
    configurations: [black], kit: true, conditions: 'Necesită suportul demonstrativ pentru proiector, cablaj cu releu și controlul degajării față de aripă.', evidence: 'Montaj demonstrativ pe traversă, pentru uz de test',
  }),
  scenario('driving-light-white', 'rigid-sr-series-20', 'incompatible', 'Pe configurația albă de test proiectorul lat interferează cu cursa furcii.', {
    configurations: [white], evidence: 'Șablon demonstrativ de degajare la comprimare',
  }),
  scenario('driving-light-yellow', 'rigid-sr-series-20', 'unknown', 'Distanța față de grilă și efortul pe traversă nu au fost măsurate.', {
    configurations: [yellow], kit: true, evidence: 'Plan de verificare a traversei pe vehicul', pending: true,
  }),
  scenario('oil-filter-2024', 'kn-kn-204', 'unknown', 'Piesă de schimb. Codul filtrului trebuie confruntat cu filetul și diametrul garniturii înainte de montaj.', {
    years: true, evidence: 'Tabelul simulat al furnizorului sugerează același filet', conflict: 'Fișa de măsurători simulată indică alt diametru al garniturii. Cere desenul tehnic înainte de validare.', pending: true,
  }),
  scenario('engine-oil', 'motul-7100-10w-50', 'conditional', 'Lubrifiant de motor pentru scenariul de revizie la temperatură ridicată.', {
    consumable: true, conditions: 'Verifică în manual gradul de vâscozitate admis și norma pentru ambreiaj umed.', evidence: 'Fișă simulată de revizie, cu revalidarea gradului SAE',
  }),
  scenario('chain-2024', 'did-525-vx3', 'conditional', 'Piesă de schimb pentru transmisia finală. Pasul lanțului nu stabilește singur lungimea ansamblului.', {
    years: true, conditions: 'Compară numărul de zale și dantura pinioanelor cu configurația fizică înainte de debitare.', evidence: 'Fișă de măsurători demonstrativă pentru transmisie',
  }),
  scenario('pads-black-yellow', 'brembo-sinter', 'unknown', 'Plăcuțele trebuie identificate prin contur, locașul știftului și codul etrierului.', {
    configurations: [black, yellow], consumable: true, evidence: 'Șablon simulat de contur · cod etrier necunoscut', pending: true,
  }),
  scenario('pads-white', 'brembo-sinter', 'incompatible', 'Conturul demonstrativ al plăcuței nu coincide cu locașul etrierului de test.', {
    configurations: [white], consumable: true, evidence: 'Suprapunere simulată pe șablon de etrier',
  }),
  scenario('chain-care', 'moto-piese-consumabile-048', 'compatible', 'Consumabil de întreținere a lanțului cu inele din configurațiile de test.', {
    consumable: true, evidence: 'Fișă demonstrativă de întreținere a transmisiei',
  }),
  scenario('surface-care', 'moto-piese-consumabile-040', 'conditional', 'Consumabil de curățare pentru suprafețele echipamentului de touring.', {
    consumable: true, conditions: 'Testează produsul pe o zonă ascunsă și evită discul de frână, șaua și comenzile.', evidence: 'Probă simulată pe panou vopsit',
  }),
  scenario('brake-disc', 'moto-piese-consumabile-032', 'incompatible', 'Piesă de schimb respinsă în simulare din cauza diametrului de prindere și a decalajului discului.', {
    years: true, evidence: 'Desen demonstrativ de flanșă cu decalaj diferit',
  }),
  scenario('check-spare-part', 'moto-piese-consumabile-056', 'unknown', 'Piesă de schimb generică din catalog. Fotografia nu permite identificarea cotei funcționale.', {
    configurations: [white], evidence: 'Anexă simulată cu dimensiunea necompletată', pending: true,
  }),
  scenario('dry-bag', 'ortlieb-dry-bag-30l', 'conditional', 'Sacul etanș se evaluează ca bagaj moale pe portbagajul posterior.', {
    conditions: 'Leagă sacul de puncte fixe, departe de evacuare și de cursa suspensiei.', excluded: [black], evidence: 'Probă demonstrativă de ancorare și degajare',
  }),
  scenario('camera-yellow', 'gopro-hero13-black', 'conditional', 'Camera se testează pe traversa frontală ca accesoriu montat pe vehicul.', {
    configurations: [yellow], kit: true, conditions: 'Folosește suportul demonstrativ ca bază și o clemă dedicată camerei cu șnur de siguranță.', evidence: 'Simulare pentru montarea accesoriilor pe traversă',
  }),
  scenario('atv-tyre', 'atv-ssv-anvelope-010', 'incompatible', 'Anvelopa de ATV este un caz negativ pentru dimensiunea și profilul jantei moto de test.', {
    consumable: true, evidence: 'Comparație demonstrativă a dimensiunilor jantei',
  }),
  scenario('chain-cleaner-year', 'moto-piese-consumabile-104', 'unknown', 'Consumabilul de curățare se testează pe lanțul montat în anul model 2024.', {
    years: true, consumable: true, evidence: 'Fișă simulată fără confirmarea compatibilității cu inelele lanțului', pending: true,
  }),
];

function fixtureId(key) {
  const hex = createHash('sha256').update('km0:vstrom-fitment-demo:' + key).digest('hex');
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-8${hex.slice(13,16)}-a${hex.slice(17,20)}-${hex.slice(20,32)}`;
}

async function seed(db, email) {
  const { rows: [actor] } = await db.query(`SELECT a.id FROM staff_accounts a WHERE lower(a.email)=lower($1) AND a.active
    AND 4=(SELECT count(DISTINCT p.permission) FROM staff_account_roles r
      JOIN staff_role_permissions p ON p.role_code=r.role_code WHERE r.staff_id=a.id
      AND p.permission IN ('vehicles.read','vehicles.manage','products.read','compatibility.review'))`, [email]);
  if (!actor) throw new Error('Select an active local operator with vehicle, catalogue and compatibility permissions');
  const { rows: [model] } = await db.query(`SELECT v.id FROM vehicles v JOIN manufacturers m ON m.id=v.manufacturer_id
    WHERE m.slug='suzuki' AND v.slug='vstrom-800de' AND v.is_demo
      AND v.archived_at IS NULL AND m.archived_at IS NULL FOR UPDATE OF v`);
  if (!model) throw new Error('The canonical demonstration Suzuki V-Strom 800DE is missing');

  const { rows: configurations } = await db.query(`SELECT id,code,model_year,is_demo FROM vehicle_variants
    WHERE vehicle_id=$1 AND publication_state IS DISTINCT FROM 'archived' ORDER BY code FOR SHARE`, [model.id]);
  if (configurations.length!==3 || configurations.some(row=>!row.is_demo || row.model_year!==2024)
    || ![yellow,black,white].every(code=>configurations.some(row=>row.code===code))) {
    throw new Error('Expected the existing yellow/blue, black and white demonstration configurations for model year 2024');
  }
  const { rows: catalogue } = await db.query(`SELECT p.id,p.slug,p.is_demo,p.compatibility_mode AS mode,p.source_sku,
      coalesce(p.presentation->'media'->0->>'src',f.payload->>'primaryImage') AS image
    FROM products p LEFT JOIN frontend_demo_records f
      ON f.collection='products' AND f.canonical_id=p.id
    WHERE p.slug=ANY($1::text[]) ORDER BY p.id FOR UPDATE OF p`, [[...new Set(scenarios.map(row=>row.slug))]]);
  const products = new Map(catalogue.map(product=>[product.slug,product]));
  for (const { slug } of scenarios) {
    const product = products.get(slug);
    if (!product || !product.image || !product.source_sku || product.mode==='not_applicable')
      throw new Error('Missing catalogue identity, eligible category or thumbnail for ' + slug);
  }
  const kitProduct = products.get(mountProduct);
  if (!kitProduct.is_demo) throw new Error('The mounting kit must belong to a demo product');
  const kitCandidate = fixtureId('mount-sku');
  await db.query(`INSERT INTO product_variants (id,product_id,sku,label,attributes,is_demo)
    VALUES ($1,$2,$3,'Kit demonstrativ · suport pentru proiector','{}',true) ON CONFLICT (sku) DO NOTHING`,
  [kitCandidate,kitProduct.id,mountSku]);
  const { rows: [kit] } = await db.query('SELECT id,product_id,is_demo FROM product_variants WHERE sku=$1', [mountSku]);
  if (!kit.is_demo || kit.product_id!==kitProduct.id) throw new Error('The existing demo mounting SKU belongs to a different product');

  let created = 0;
  for (const row of scenarios) {
    const association = fixtureId(row.key);
    const history = await db.query('SELECT 1 FROM compatibility_assertions WHERE association_id=$1 LIMIT 1', [association]);
    if (history.rowCount) continue;
    const product = products.get(row.slug);
    const scope = configurations.filter(config=>!row.configurations || row.configurations.includes(config.code));
    const included = scope.filter(config=>!row.excluded?.includes(config.code));
    const configIds = included.map(config=>config.id);
    const overlap = await db.query(`SELECT 1 FROM latest_compatibility_rules WHERE vehicle_variant_id=ANY($1::uuid[])
      AND product_id=$2 AND NOT archived LIMIT 1`, [configIds,product.id]);
    if (overlap.rowCount) throw new Error('An existing fitment rule overlaps demo scenario ' + row.key);
    const input = fitmentInput.parse({
      productId: product.id, productVariantId: null,
      applicability: row.configurations?'configurations':row.years?'years':'model',
      configurationIds: row.configurations?configIds:[],
      excludedConfigurationIds: scope.filter(config=>row.excluded?.includes(config.code)).map(config=>config.id),
      fromYear: row.years?2024:null, toYear: row.years?2024:null,
      verdict: row.verdict, origin: row.oem?'oem':'aftermarket', usage: row.consumable?'consumable':'accessory',
      conditions: row.conditions??null, exclusions: row.excluded?'Configurația exclusă are un portbagaj diferit în scenariul de test.':null,
      requiredComponentIds: row.kit?[kit.id]:[], evidenceType: row.oem?'manufacturer_catalogue':row.conflict?'supplier_document':'workshop_test',
      evidence: 'DEMO · '+row.evidence, documentId: null, documentPage: null, notes: row.notes,
    });
    const { productId, productVariantId, documentId, evidence, conditions, verdict, ...editFields } = input;
    const reference = row.oem?'DEMO-OEM-VS800DE-'+row.key.toUpperCase():product.source_sku;
    const details = { ...editFields, demoScenario: { reference, ...(row.conflict&&{conflictEvidence:'DEMO · '+row.conflict}) } };
    const verification = row.pending?'pending':'verified';
    let revision;
    for (const config of included) {
      revision = randomUUID();
      await db.query(`INSERT INTO compatibility_assertions
        (id,association_id,vehicle_variant_id,product_id,product_variant_id,matched_year,verdict,evidence,conditions,
         archived,reviewed_by,reviewed_at,verification_status,fitment_details,evidence_document_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,false,$10,clock_timestamp(),$11,$12,$13)`,
      [revision,association,config.id,productId,productVariantId,config.model_year,verdict==='conditional'?'compatible':verdict,
        evidence,conditions,actor.id,verification,JSON.stringify(details),documentId]);
    }
    await writeAudit(db,actor.id,'compatibility.fitment.demo_seed',model.id,'staff',{
      association, after:{ revision, productId, configurations:configIds, verification, verdict, conditions, evidence, settings:details },
    });
    created += 1;
  }
  return { created, existing:scenarios.length-created, configurations:configurations.length, products:products.size };
}

async function main() {
  if (!localDemoDatabaseEnabled()) throw new Error('Requires ENVIRONMENT=development and a loopback PostgreSQL database with a _local name');
  const email = process.argv[2]?.trim();
  if (!email || process.argv.length!==3) throw new Error('Usage: npm run seed:fitment-demo -- <existing staff email>');
  const database = await Database.create();
  try {
    console.log(JSON.stringify(await database.transaction(client=>seed(client,email))));
  } finally {
    await database.onApplicationShutdown();
  }
}

main().catch(error=>{
  console.error(error.message);
  process.exitCode = 1;
});
