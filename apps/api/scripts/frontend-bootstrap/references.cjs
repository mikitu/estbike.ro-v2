function indexRecords(records) {
  const index = new Map();
  for (const row of records) {
    const group = index.get(row.collection) ?? new Map();
    index.set(row.collection, group);
    group.set(row.key, row);
  }
  return index;
}

function references(records) {
  const index = indexRecords(records);
  const links = new Map();
  const issues = new Map();
  const media = new Map();
  const group = collection => index.get(collection) ?? new Map();
  const find = (collection, predicate) => [...group(collection).values()].filter(({ payload }) => predicate(payload));
  const category = slug => group('product-categories').get(slug);
  const product = value => group('products').get(value) ?? find('products', item => item.slug === value)[0];
  function issue(row, relationship, value, reason) {
    const id = JSON.stringify([row.collection, row.key, relationship, value, reason]);
    issues.set(id, { collection: row.collection, key: row.key, relationship, value, reason });
  }
  function link(row, relationship, target, original) {
    if (original === undefined || original === null || original === '') return;
    if (!target) {
      issue(row, relationship, original, 'No matching source record');
      return;
    }
    const edge = [row.collection, row.key, relationship, target.collection, target.key];
    links.set(JSON.stringify(edge), edge);
  }

  const fragmentDirectories = {
    'lib/universe-landing.ts': 'categories/',
    'lib/vehicles/detail-data.ts': 'vehicles/suzuki-detail/',
    'components/vehicles/manufacturer-universe-selector.tsx': 'vehicles/manufacturer-nav/',
  };

  function mediaRefs(row, field, value) {
    if (Array.isArray(value)) return value.forEach(item => mediaRefs(row, field, item));
    if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) mediaRefs(row, key, item);
      return;
    }
    if (typeof value !== 'string' || !/^(?:https?:\/\/|(?:\/?[\w-]+\/)*[\w-])[^\s]*\.(?:avif|gif|gpx|jpe?g|png|svg|webp|pdf)(?:[?#][^\s]*)?$/i.test(value)) return;
    const external = /^https?:\/\//i.test(value);
    const originalPath = value.split(/[?#]/)[0];
    const fragment = (row.collection === 'cms-source' || row.collection === 'source-config') && !originalPath.includes('/');
    const template = fragment && originalPath.startsWith('-');
    const directory = (fragment && fragmentDirectories[row.source]) || '';
    const url = external || template ? value : originalPath.startsWith('/') ? originalPath
      : originalPath.startsWith('assets/') ? '/' + originalPath : '/assets/' + directory + originalPath;
    const target = group('media').get(url);
    const status = external ? 'external' : template ? 'template-fragment' : target ? 'present' : 'unresolved';
    if (row.collection !== 'media') {
      const key = JSON.stringify([row.collection, row.key, value]);
      media.set(key, { collection: row.collection, key: row.key, field, reference: value, url, status });
      if (target) link(row, 'media', target, value);
    }
  }

  const garageRecords = new Set(['garage-appointments', 'garage-reminders', 'garage-history', 'garage-documents']);
  for (const row of records) {
    const item = row.payload;
    mediaRefs(row, '', item);
    if (row.collection === 'vehicle-routes') link(row, 'vehicle', group('vehicles').get(item.vehicleKey), item.vehicleKey);
    if (row.collection === 'manufacturer-routes') link(row, 'manufacturer', group('manufacturers').get(item.manufacturerId), item.manufacturerId);
    if (row.collection === 'product-routes') link(row, 'product', product(item.productId), item.productId);
    if (row.collection === 'article-routes') link(row, 'article', group('articles').get(item.articleId), item.articleId);
    if (row.collection === 'vehicles') {
      link(row, 'manufacturer', group('manufacturers').get(item.brandId), item.brandId);
      link(row, 'universe', group('adventure-universes').get(item.universe), item.universe);
      for (const slug of new Set([...(item.accessoryIds ?? []), ...(item.oemAccessoryIds ?? [])])) link(row, 'accessory', product(slug), slug);
    }
    if (row.collection === 'vehicle-listings' || row.collection === 'vehicle-variants') {
      const definition = item.definitionId ?? item.listing.definitionId;
      link(row, 'vehicle', group('vehicles').get(item.universe + '/' + definition), definition);
      if (item.listing) {
        link(row, 'primary-variant', group('vehicle-variants').get(item.universe + '/' + item.listing.primaryVariantId), item.listing.primaryVariantId);
        link(row, 'shop-product', product(item.listing.shopProductId), item.listing.shopProductId);
      }
      if (item.variant) {
        link(row, 'listing', group('vehicle-listings').get(item.universe + '/' + item.listingId), item.listingId);
        for (const location of item.variant.locationIds.filter(value => value !== 'furnizor')) {
          link(row, 'store', group('store-locations').get(location), location);
        }
      }
    }
    if (row.collection === 'products') {
      link(row, 'brand', group('product-brands').get(item.brandId), item.brandId);
      link(row, 'category', category(item.categoryId), item.categoryId);
      for (const slug of item.universeIds) link(row, 'universe', group('adventure-universes').get(slug), slug);
      for (const field of ['relatedProductIds', 'complementaryProductIds', 'recommendedProductIds']) {
        for (const id of item[field]) link(row, field, product(id), id);
      }
    }
    if (['product-variants', 'product-compatibility', 'product-reviews', 'product-questions'].includes(row.collection)) {
      link(row, 'product', product(item.productId), item.productId);
    }
    if (row.collection === 'product-compatibility') {
      const rule = item.rule;
      const matches = find('vehicles', vehicle => vehicle.manufacturer === rule.manufacturer && vehicle.model === rule.model
        && vehicle.type === rule.vehicleType && Number(vehicle.year) === rule.year);
      if (matches.length === 1 && !rule.platform && !rule.version) {
        link(row, 'vehicle-definition', matches[0], matches[0].key);
      } else {
        issue(row, 'vehicle-definition', [rule.manufacturer, rule.model, rule.year], 'Original text rule has no unambiguous canonical target at its stated specificity');
      }
      for (const id of rule.requiredProductIds ?? []) link(row, 'required-product', product(id), id);
    }
    if (row.collection === 'articles') {
      for (const slug of item.relatedProductSlugs) link(row, 'related-product', product(slug), slug);
      for (const slug of item.relatedDestinationSlugs) link(row, 'related-route', group('adventure-routes').get(slug), slug);
    }
    if (['articles', 'adventure-routes', 'adventure-events', 'kit-templates', 'kit-defaults'].includes(row.collection)) {
      for (const slug of item.universes ?? (item.universe ? [item.universe] : [])) link(row, 'universe', group('adventure-universes').get(slug), slug);
      for (const slug of item.seasons ?? (item.season ? [item.season] : [])) {
        if (slug !== 'tot-anul') link(row, 'season', group('adventure-seasons').get(slug), slug);
      }
    }
    if (row.collection === 'kit-templates') {
      for (const slot of item.slots) link(row, 'slot-category', category(slot.category), slot.category);
    }
    if (row.collection === 'garage-vehicles') {
      const matches = find('vehicles', vehicle => vehicle.id === item.definitionId);
      link(row, 'vehicle-definition', matches.length === 1 ? matches[0] : undefined, item.definitionId);
    }
    if (garageRecords.has(row.collection)) {
      link(row, 'garage-vehicle', group('garage-vehicles').get(item.vehicleId), item.vehicleId);
      link(row, 'service-category', group('service-categories').get(item.categoryId), item.categoryId);
      link(row, 'store', group('store-locations').get(item.locationId), item.locationId);
      link(row, 'garage-history', group('garage-history').get(item.recordId), item.recordId);
    }
  }
  return { links: [...links.values()], issues: [...issues.values()], media: [...media.values()] };
}
module.exports = { indexRecords, references };
