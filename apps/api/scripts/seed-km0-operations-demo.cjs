const { createHash, randomUUID } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { existsSync, readFileSync, writeFileSync, renameSync } = require('node:fs');
const { join } = require('node:path');

const apiDirectory = join(__dirname, '..');
const statePath = join(apiDirectory, '.km0-demo-operations.json');
const assets = join(apiDirectory, '../web/public/assets');
const api = new URL(process.env.KM0_DEMO_API_URL ?? 'http://127.0.0.1:3003');
const database = new URL(process.env.DATABASE_URL);
const mediaOrigin = 'http://127.0.0.1:4567';
const tag = 'DEMO EST-65';
const operator = process.env.KM0_DEV_STAFF_TOKEN;

if (process.env.ENVIRONMENT !== 'development' || process.env.NODE_ENV === 'production'
  || database.hostname !== '127.0.0.1' || database.port !== '5432' || database.pathname !== '/km0_demo_local'
  || api.href !== 'http://127.0.0.1:3003/' || process.env.AWS_ENDPOINT_URL !== mediaOrigin
  || process.env.AWS_S3_BUCKET !== 'estbike-media-dev' || !/^ks_[\w-]{43}$/.test(operator ?? '')) {
  throw new Error('Configure the development staff session, km0_demo_local, the local API and the estbike-media-dev bucket.');
}

function date(offset = 0) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Bucharest' }).format(new Date());
  return new Date(Date.parse(today) + offset * 86400000).toISOString().slice(0, 10);
}

const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : { date: date(), completed: {} };
const name = (title) => tag + ' · ' + title;
const fromSeedDate = (offset) => new Date(Date.parse(state.date) + offset * 86400000).toISOString().slice(0, 10);
const reservationId = () => {
  if (!state.reservationId) state.reservationId = randomUUID();
  return state.reservationId;
};

function persist() {
  writeFileSync(statePath + '.tmp', JSON.stringify(state, null, 2) + '\n', { mode: 0o600 });
  renameSync(statePath + '.tmp', statePath);
}

async function once(key, action) {
  if (Object.hasOwn(state.completed, key)) return state.completed[key];
  const result = await action();
  state.completed[key] = result ?? null;
  persist();
  return result;
}

async function request(route, method = 'GET', input, token = operator) {
  const endpoint = new URL('/v1/staff/' + route, api);
  const response = await fetch(endpoint, {
    method, redirect: 'error', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
    body: input === undefined ? undefined : JSON.stringify(input),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(method + ' ' + route + ' → ' + response.status + ' ' + JSON.stringify(error.message ?? ''));
  }
  const body = await response.text();
  return body ? JSON.parse(body) : null;
}

const get = (route) => request(route);
function mutate(method, route, input, token) {
  const operation = createHash('sha256').update(JSON.stringify([method, route, input])).digest('hex');
  return once(operation, () => request(route, method, input, token));
}
const post = (route, input, token) => mutate('POST', route, input, token);
const patch = (route, input) => mutate('PATCH', route, input);

async function upload({ authorization, filename, mime, bytes }) {
  if (new URL(authorization.url).origin !== mediaOrigin) throw new Error('Upload must target LocalStack.');
  const form = new FormData();
  for (const [key, value] of Object.entries(authorization.fields)) form.append(key, value);
  form.append('file', new Blob([bytes], { type: mime }), filename);
  const response = await fetch(authorization.url, { method: 'POST', body: form, redirect: 'error', signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error('LocalStack upload ' + filename + ' → ' + response.status);
}

async function productPhoto(productId, filename) {
  return once('product-photo:' + productId, async () => {
    const route = 'products/' + productId;
    const { version } = await get(route);
    const bytes = readFileSync(join(assets, 'products', filename));
    const mime = 'image/webp';
    const authorization = await request(route + '/uploads', 'POST', { filename, type: mime, bytes: bytes.length, expectedVersion: version });
    await upload({ authorization, filename, mime, bytes });
    await request(route + '/uploads/complete', 'POST', { expectedVersion: version, uploadId: authorization.uploadId });
    return authorization.uploadId;
  });
}

async function showroomPhoto(route, filename, title, kind) {
  return once('showroom-photo:' + route, async () => {
    const { revision } = await get(route);
    const mime = 'image/webp';
    const bytes = readFileSync(join(assets, 'vehicles', filename));
    const endpoint = route + '/assets';
    const authorization = await request(endpoint, 'POST', {
      expectedRevision: revision, filename, mime, bytes: bytes.length, kind, title, visibility: 'public',
    });
    await upload({ authorization, filename, mime, bytes });
    await request(endpoint + '/complete', 'POST', { expectedRevision: revision, uploadId: authorization.uploadId });
    return authorization.uploadId;
  });
}

async function catalogue(warehouseId) {
  const category = await post('categories', { name: name('Echipamente și consumabile'), slug: 'demo-est65-echipamente' });
  const brand = await post('product-brands', { name: name('Nord Trail'), slug: 'demo-est65-nord-trail' });
  const sample = [
    { title: 'Cască Adventure grafit', sku: 'DEMO-EST65-CASCA-M', option: 'M · Grafit', file: 'airoh-commander-2.webp', retail: '124900', net: '71000', quantity: 9, gtin: '2000000000657' },
    { title: 'Geacă Touring 4 anotimpuri', sku: 'DEMO-EST65-GEACA-L', option: 'L · Gri', file: 'revit-sand-4-h2o-hd.webp', retail: '139900', net: '82000', quantity: 4, gtin: '2000000000664' },
    { title: 'Plăcuțe frână touring', sku: 'DEMO-EST65-PLACUTE', option: 'Set față', file: 'garage-brembo-pads.webp', retail: '16900', net: '8200', quantity: 12, gtin: '2000000000671' },
  ];
  const products = [];
  for (const entry of sample) {
    const product = await post('products', {
      name: name(entry.title), categoryId: category.id, brandId: brand.id,
      description: 'Exemplu de catalog KM0, cu fotografie de referință și prețuri de test.',
    });
    const variant = await post('products/' + product.id + '/variants', { sku: entry.sku, label: entry.option, attributes: {} });
    await once('identity:' + variant.id, async () => {
      const { version } = await get('products/' + product.id);
      return request('catalogue/variants/' + variant.id + '/identity', 'PATCH', {
        gtin: entry.gtin, mpn: entry.sku, expectedVersion: version,
      });
    });
    const pricing = 'pricing/variants/' + variant.id;
    await post(pricing + '/history', { currency: 'RON', amountMinor: entry.retail });
    await post(pricing + '/costs', { currency: 'RON', expectedId: null, reference: tag, amountMinor: entry.net });
    await post(pricing + '/tax', { currency: 'RON', expectedId: null, reference: tag, vatBasisPoints: 2100, priceBasis: 'gross' });
    await post('inventory/' + warehouseId + '/movements', { variantId: variant.id, delta: entry.quantity, reason: name('Recepție stoc inițial') });
    const imageId = await productPhoto(product.id, entry.file);
    products.push({ productId: product.id, variantId: variant.id, imageId, gtin: entry.gtin, quantity: entry.quantity });
  }
  const reconciliation = await post('inventory/' + warehouseId + '/reconciliation', {
    externalWarehouse: name('Extras simulare'), reference: 'DEMO-EST65-RECONCILIERE',
    capturedAt: fromSeedDate(-1) + 'T09:00:00.000Z',
    items: products.map(({ gtin, quantity }, index) => ({ gtin, quantity: quantity + (index === 1 ? 2 : 0) })),
  });
  await post('pricing/commercial-exchange', { side: 'buy_eur', effectiveOn: fromSeedDate(-1), rate: '5.1250', evidence: name('Cotație manuală simulată') });
  return { products, reconciliationId: reconciliation.id };
}

async function promotions(products) {
  const route = 'promotions';
  const partner = await post(route + '/partners', { name: name('Club Touring'), kind: 'club' });
  const campaigns = [];
  for (const [index, status] of ['draft', 'paused', 'active'].entries()) {
    const campaign = await post(route + '/campaigns', { name: name(['Lansare sezon', 'Pachete touring', 'Echipamente weekend'][index]), configuration: {
      currency: 'RON', discount: { type: 'percentage', basisPoints: 500 + index * 250 }, maxRedemptions: 50,
      customerMode: 'any', allowPublicPromotion: false, commercialApprovalReference: tag, targets: [],
    } });
    await post(route + '/campaigns/' + campaign.id + '/codes', { code: 'DEMOEST65-' + (index + 1), maxRedemptions: 20 });
    if (status !== 'draft') {
      const active = await patch(route + '/campaigns/' + campaign.id + '/state', { state: 'active', expectedVersion: campaign.version });
      if (status === 'paused') await patch(route + '/campaigns/' + campaign.id + '/state', { state: status, expectedVersion: active.version });
    }
    campaigns.push(campaign.id);
  }
  const particular = await post(route + '/campaigns', { name: name('Piese selectate'), configuration: {
    currency: 'RON', discount: { type: 'percentage', basisPoints: 1000 }, maxRedemptions: null, customerMode: 'any',
    allowPublicPromotion: false, commercialApprovalReference: tag,
    targets: [{ kind: 'variant', id: products[2].variantId, mode: 'include' }],
  } });
  return { campaigns: [...campaigns, particular.id], partnerId: partner.id };
}

async function demoTechnician() {
  const email = 'km0-est65-tehnic@example.test';
  const token = execFileSync(process.execPath, ['dist/dev-session.js', email, 'operator'], {
    cwd: apiDirectory, encoding: 'utf8', env: { ...process.env, NODE_ENV: 'development' },
  }).trim();
  const person = await request('me', 'GET', undefined, token);
  const { items } = await get('directory?q=' + person.id);
  if (items[0].name !== name('Tehnician atelier')) {
    await patch('directory/' + person.id, { name: name('Tehnician atelier'), expectedRevision: items[0].revision });
  }
  return { id: person.id, token };
}

async function office(me, tech) {
  const deadline = fromSeedDate(2);
  const fromTech = await post('tasks', {
    title: name('Confirmă revizia înainte de predare'), detail: 'Scenariu intern pentru fluxul de notificări.', dueOn: deadline, assigneeId: me.id,
  }, tech.token);
  const done = await post('tasks', { title: name('Revizuiește stocul consumabilelor'), detail: 'Exemplu de sarcină închisă.', dueOn: deadline, assigneeId: me.id });
  await patch('tasks/' + done.id, { type: 'state', expectedRevision: 1, status: 'done' });
  await post('tasks', { title: name('Verifică fișa tehnică din showroom'), detail: 'Verificare demonstrativă a fotografiei și documentului.', dueOn: null, assigneeId: tech.id });
  await post('roles', { code: 'custom-demo-est65-catalog', permissions: ['products.read'] });
  return { taskId: fromTech.id };
}

async function workshop(locationId, warehouseId, tech, partVariantId) {
  const team = 'workshop/technical-team';
  const planning = 'workshop/planning';
  const intake = 'workshop/intake';
  const day = state.date;
  const weekday = new Date(day).getUTCDay() || 7;
  const later = fromSeedDate(2);
  const client = await post('customers', { name: name('Client atelier'), email: 'service-est65@example.test' });
  await post(team + '/member', { staffId: tech.id, locationId, active: true, expectedRevision: null, role: name('Tehnician moto'), universes: ['moto'] });
  const competency = await post(team + '/competencies', { name: name('Sisteme de frânare'), category: 'Mecanică', universe: 'moto', manufacturerId: null });
  await patch(team + '/member/' + tech.id + '/competency', { competencyId: competency.id, active: true, verified: true, note: tag });
  await post(team + '/requirements', { locationId, category: 'frane', competencyId: competency.id, required: true });
  await post(team + '/member/' + tech.id + '/certifications', {
    title: name('Diagnoză moto'), issuer: name('Academia atelier'), manufacturerId: null, reference: 'DEMO-EST65-CERT',
    issuedOn: fromSeedDate(-60), expiresOn: fromSeedDate(360), indefinite: false, verified: true, notes: tag, active: true,
  });
  const resource = await post(planning + '/resources', { locationId, name: name('Elevator moto'), type: 'lift', active: true });
  for (const assignment of [{}, { technicianId: tech.id }, { resourceId: resource.id }]) {
    await post(planning + '/hours', { locationId, weekday, open: 540, close: 1080, technicianId: null, resourceId: null, ...assignment });
  }
  await post(planning + '/blocks', { locationId, day, begin: 780, end: 810, reason: name('Pauză tehnică'), technicianId: tech.id, resourceId: null });
  const requestBase = {
    customerId: client.id, locationId, day, category: 'frane',
    vehicle: { type: 'motocicletă', manufacturer: 'Nord Trail', model: 'Touring 650' }, source: 'phone',
  };
  const serviceRequest = await post(intake, { ...requestBase, description: name('Înlocuire plăcuțe și test frânare') });
  const triage = await patch(intake + '/' + serviceRequest.id, {
    expectedVersion: 1, assignedTo: tech.id, priority: 'normal', assessment: name('Uzură confirmată la puntea față'), estimateMinutes: 60, followUp: day,
  });
  const ready = await patch(intake + '/' + serviceRequest.id + '/lifecycle', { expectedVersion: triage.revision, state: 'ready', reason: tag });
  const appointment = await patch(planning + '/' + serviceRequest.id + '/slot', {
    expectedVersion: ready.revision, locationId, day, begin: 600, end: 660, technicianId: tech.id, resourceId: resource.id, confirm: true, note: tag,
  });
  await post(intake, { ...requestBase, day: later, category: 'intretinere', description: name('Revizie la 10.000 km'), source: 'email' });
  await patch(planning + '/' + serviceRequest.id + '/reception', {
    expectedVersion: appointment.revision, outcome: 'arrived', mileage: '10125', readingUnit: 'km', registration: '', serial: '',
    issue: 'Zgomot la frânare', condition: 'Inspecție vizuală efectuată', reason: '',
  });
  const order = await post('workshop/orders', { appointmentId: serviceRequest.id, locationId, summary: name('Frânare față') });
  const job = 'workshop/jobs/' + order.id;
  let current = await patch(job, { expectedRevision: 1, summary: name('Frânare față'), technicianId: tech.id, diagnosis: 'Plăcuțe aproape de limita de uzură', expectedOn: day });
  const stage = (state, next, note = '') => patch(job + '/stage', { expectedRevision: state.revision, stage: next, note });
  current = await stage(current, 'diagnosis');
  const operation = { label: name('Schimb plăcuțe și probe'), notes: 'Exemplu de fișă atelier', plannedMinutes: 60, technicianId: tech.id };
  current = await post(job + '/operations', { ...operation, expectedRevision: current.revision, status: 'pending' });
  const [line] = (await get(job + '/operations')).items;
  const issued = await post('workshop/quotations', { orderId: order.id, currency: 'RON', scope: name('Manoperă și piese'), validUntil: later });
  const quotePath = 'workshop/quotations/' + issued.id;
  let quote = await post(quotePath + '/lines', {
    expectedRevision: issued.revision, kind: 'labour', description: 'Înlocuire plăcuțe', skuId: null, operationId: line.id,
    quantity: 1000, unitMinor: '15000', discount: 0, vat: 2100, taxReference: tag, priceReference: name('Tarif atelier'),
  });
  quote = await patch(quotePath + '/lifecycle', { expectedRevision: quote.revision, action: 'issue' });
  current = await stage(current, 'awaiting_approval', tag);
  await patch(quotePath + '/lifecycle', { expectedRevision: quote.revision, action: 'accept', reference: 'DEMO-EST65-ACORD', method: 'written' });
  current = await stage(current, 'in_progress');
  const parts = 'workshop/parts';
  await post(parts + '/warehouse', { workshopId: locationId, warehouseId });
  const part = await post(parts, { workshopId: locationId, orderId: order.id, variantId: partVariantId, title: 'Set plăcuțe față', quantity: 1, note: tag });
  const hold = reservationId();
  await post(parts + '/' + part.id + '/holds', { reservationId: hold, quantity: 1, duration: 90, reference: tag });
  await patch(parts + '/' + part.id + '/holds', { reservationId: hold, action: 'issue' });
  const { issues } = await get(parts + '/' + part.id);
  await once('consume:' + part.id, () => request(parts + '/' + part.id + '/issues/' + issues[0].id, 'POST', {
    id: randomUUID(), quantity: 1, kind: 'consumed', reference: tag,
  }));
  current = await post(job + '/time', { operationId: line.id, action: 'manual', minutes: 48, note: tag });
  current = await post(job + '/operations', { ...operation, id: line.id, expectedRevision: current.revision, status: 'completed' });
  current = await stage(current, 'quality');
  current = await patch(job + '/quality', { expectedRevision: current.revision, passed: true, note: name('Verificări finale trecute') });
  current = await stage(current, 'handover');
  await stage(current, 'delivered', name('Predat clientului fictiv'));
  const inDiagnosis = await post(intake, { ...requestBase, category: 'diagnoza', description: name('Zgomot la pornire la rece') });
  const confirmed = await patch(planning + '/' + inDiagnosis.id + '/slot', {
    expectedVersion: 1, locationId, day, begin: 690, end: 750, technicianId: tech.id, resourceId: resource.id, confirm: true, note: tag,
  });
  await patch(planning + '/' + inDiagnosis.id + '/reception', {
    expectedVersion: confirmed.revision, outcome: 'arrived', mileage: '23100', readingUnit: 'km', registration: '', serial: '',
    issue: 'Zgomot la rece', condition: 'Motocicleta a fost recepționată', reason: '',
  });
  const activeOrder = await post('workshop/orders', { appointmentId: inDiagnosis.id, locationId, summary: name('Diagnoză pornire') });
  const activeJob = 'workshop/jobs/' + activeOrder.id;
  const active = await patch(activeJob, {
    expectedRevision: 1, summary: name('Diagnoză pornire'), technicianId: tech.id, diagnosis: 'Se verifică tensiunea și codurile de eroare', expectedOn: day,
  });
  await patch(activeJob + '/stage', { expectedRevision: active.revision, stage: 'diagnosis', note: tag });
  await post('workshop/quotations', { orderId: activeOrder.id, currency: 'RON', scope: name('Diagnoză inițială'), validUntil: later });

  const scheduled = await post(intake, { ...requestBase, category: 'suspensie', description: name('Reglaj suspensie spate') });
  await patch(planning + '/' + scheduled.id + '/slot', {
    expectedVersion: 1, locationId, day, begin: 840, end: 900, technicianId: tech.id, resourceId: resource.id, confirm: true, note: tag,
  });
  const history = await get('workshop/service-history?locationId=' + locationId);
  const completed = history.items.find((item) => item.orderId === order.id);
  if (!completed) throw new Error('Service history omitted the delivered demo job.');
  await post('workshop/service-history/' + completed.id + '/addenda', {
    kind: 'recommendation', note: name('Reverificare după 500 km'), reference: 'DEMO-EST65-PREDARE', dueOn: later,
  });
  return { requestId: serviceRequest.id, orderId: order.id, quoteId: issued.id, partId: part.id, historyId: completed.id, activeOrderId: activeOrder.id, scheduledId: scheduled.id };
}

function demoSheet() {
  const content = 'BT /F1 22 Tf 50 777 Td (DEMO EST-65 - Fisa de service) Tj /F1 12 Tf 0 -43 Td (Exemplu de document intern pentru registrul Showroom.) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += (index + 1) + ' 0 obj\n' + object + '\nendobj\n';
    return String(offset).padStart(10, '0') + ' 00000 n \n';
  });
  const xref = pdf.length;
  pdf += 'xref\n0 6\n0000000000 65535 f \n' + offsets.join('') + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  return Buffer.from(pdf);
}

async function showroom(partVariantId) {
  const manager = 'showroom-manager/';
  const manufacturer = await post(manager + 'manufacturers', { name: name('Nord Trail Motorcycles'), universes: ['moto'], country: 'România' });
  const model = await post(manager + 'models', {
    model: name('Nord Trail Touring 650'), manufacturerId: manufacturer.id, universe: 'moto', discipline: 'Adventure',
    description: 'Configurație demonstrativă cu imagine de referință, fără ofertă reală.',
  });
  const imageId = await showroomPhoto(manager + 'models/' + model.id, 'royal-enfield-himalayan-450.webp', 'Imagine ilustrativă · Touring', 'image');
  const configuration = await post('vehicles/' + model.id + '/variants', {
    code: 'demo-est65-touring-650', label: name('Touring · Grafit'), modelYear: 2026, saleMode: 'quote_required', specifications: {},
  });
  const doc = await post('showroom-documents', {
    title: name('Fișă de service touring'), type: 'manual', reference: 'DEMO-EST65-DOC-01', description: 'Fișă demonstrativă.',
    language: 'ro', originalDate: null, versionLabel: '1', provenance: tag, rightsReference: '', visibility: 'internal', externalUrl: null,
    association: { target: 'configuration', targetId: configuration.id, generationId: null, year: null, note: tag },
  });
  await once('showroom-document:' + doc.id, async () => {
    const route = 'showroom-documents/' + doc.id + '/upload';
    const bytes = demoSheet();
    const filename = 'fisa-service-demo-est65.pdf';
    const mime = 'application/pdf';
    const authorization = await request(route, 'POST', { expectedRevision: 1, filename, mime, bytes: bytes.length });
    await upload({ authorization, filename, mime, bytes });
    return request(route + '/complete', 'POST', { expectedRevision: 1, uploadId: authorization.uploadId });
  });
  await post('showroom-oem', {
    variantId: configuration.id, productVariantId: partVariantId, title: name('Plăcuțe de frână touring'),
    reference: 'DEMO-EST65-OEM', evidence: 'Exemplu pentru registrul de verificare', sourceType: 'catalogue',
    locator: 'Fișă demo', documentId: doc.id, verdict: 'unknown', conditions: '', supersedesId: null,
  });
  return { manufacturerId: manufacturer.id, modelId: model.id, configurationId: configuration.id, imageId, documentId: doc.id };
}

async function main() {
  const me = await get('me');
  persist();
  const depot = await post('locations', { name: name('Depozit central'), capabilities: ['warehouse'] });
  const atelier = await post('locations', { name: name('Atelier București'), capabilities: ['workshop'] });
  const { products, reconciliationId } = await catalogue(depot.id);
  const tech = await demoTechnician();
  const summary = {
    seedDate: state.date, depotId: depot.id, workshopLocationId: atelier.id, reconciliationId, products,
    office: await office(me, tech),
    promotions: await promotions(products),
    workshop: await workshop(atelier.id, depot.id, tech, products[2].variantId),
    showroom: await showroom(products[2].variantId),
  };
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
