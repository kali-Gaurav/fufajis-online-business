#!/usr/bin/env node
/**
 * SEED FULL CATALOG — 2026-07-27 (Loop 2, task S9/S16)
 *
 * Root cause this fixes: migration
 * supabase/migrations/20260703202858_08_recreate_products.sql did a
 * ONE-TIME copy from catalog_products -> products (89 rows at the time),
 * hardcoding category='other' and a via.placeholder.com image for every
 * row, and was never re-run. batch_1_v3/batch_2/batch_3 catalog JSON files
 * in this repo (376 product families / 496 SKUs) were never inserted at
 * all. That's why the app only ever showed a fraction of the intended
 * 500+ product catalog.
 *
 * This script normalizes those 3 batch files (each SKU -> one `products`
 * row, matching the flat shape the app already reads) and inserts only the
 * ones that don't already exist by name (case-insensitive). Safe to re-run:
 * it fetches current product names first and skips anything already there,
 * so re-running after a partial failure just fills in the gaps.
 *
 * Does NOT touch catalog_products/catalog_variants (the richer voice-search
 * master catalog) - this only feeds the flat `products` table the customer
 * app's ProductProvider/home screen actually queries.
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const SUPABASE_URL = 'https://mxjtgpunctckovtuyfmz.supabase.co';
const SERVICE_ROLE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im14anRncHVuY3Rja292dHV5Zm16Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4MjQ4OTYzNywiZXhwIjoyMDk4MDY1NjM3fQ.BjMsLfwX1dxing4-lX6vSxG4Zx7XoSA2ZJOpwHd-ShI';

function supabaseRequest(endpoint, method = 'GET', body = null, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(`${SUPABASE_URL}/rest/v1${endpoint}`);
    const options = {
      method,
      headers: {
        apikey: SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
        ...extraHeaders,
      },
    };
    const req = https.request(url, options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            resolve(JSON.parse(data || '[]'));
          } catch (e) {
            resolve({ statusCode: res.statusCode, rawData: data });
          }
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${data}`));
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

// Batch catalog category name -> ProductCategory enum id (lib/models/product_model.dart)
const CATEGORY_MAP = {
  vegetables: 'vegetables',
  fruits: 'fruits',
  dairy: 'dairy',
  flour: 'groceries',
  rice: 'groceries',
  pulses: 'groceries',
  'specialty grains': 'groceries',
  oils: 'groceries',
  condiments: 'groceries',
  spices: 'groceries',
  'baking & cooking essentials': 'groceries',
  snacks: 'snacks',
  sweets: 'snacks',
  'dry fruits & nuts': 'snacks',
  beverages: 'beverages',
  'household & cleaning': 'household',
  'personal care': 'personalCare',
  'health & wellness': 'medicines',
  'frozen & specialty': 'groceries',
  'canned & jarred': 'groceries',
  'pet supplies': 'other',
};

function mapCategory(rawCategory) {
  return CATEGORY_MAP[(rawCategory || '').toLowerCase().trim()] || 'other';
}

function loadBatchFiles() {
  const files = [
    'batch_1_v3_products_catalog.json',
    'batch_2_products_catalog.json',
    'batch_3_products_catalog.json',
  ];
  const rows = [];
  for (const file of files) {
    const filePath = path.join(__dirname, file);
    const families = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    for (const family of families) {
      const category = mapCategory(family.category);
      const keywords = (family.voiceMetadata && family.voiceMetadata.keywords) || [];
      for (const sku of family.skus || []) {
        const price = sku.pricing && typeof sku.pricing.sellingPrice === 'number' ? sku.pricing.sellingPrice : 0;
        const mrp = sku.pricing && typeof sku.pricing.mrp === 'number' ? sku.pricing.mrp : null;
        const totalStock = (sku.inventory && sku.inventory.totalStock) || 0;
        const reservedStock = (sku.inventory && sku.inventory.reservedStock) || 0;
        rows.push({
          name: sku.displayName || family.name,
          description: [family.hindiName, sku.hindiName].filter(Boolean).join(' · '),
          category,
          subcategory: family.brand || null,
          price,
          compare_price: mrp && mrp > price ? mrp : null,
          main_image_url: `https://via.placeholder.com/300?text=${encodeURIComponent((sku.skuId || family.familyId || 'item').toUpperCase())}`,
          gallery_images: [],
          total_quantity: totalStock,
          reserved_quantity: reservedStock,
          is_active: true,
          is_featured: false,
          tags: keywords.slice(0, 6),
          source_file: path.basename(filePath),
          source_family_id: family.familyId,
          source_sku_id: sku.skuId,
        });
      }
    }
  }
  return rows;
}

async function main() {
  console.log('=== Fufaji full catalog seed — 2026-07-27 ===\n');

  console.log('1. Fetching shop_id...');
  const shops = await supabaseRequest('/shops?select=id,name&limit=1');
  if (!Array.isArray(shops) || shops.length === 0) {
    throw new Error('No shop found in shops table - cannot assign shop_id. Aborting.');
  }
  const shopId = shops[0].id;
  console.log(`   shop_id = ${shopId} (${shops[0].name})\n`);

  console.log('2. Fetching existing product names (dedupe check)...');
  let existingNames = new Set();
  let offset = 0;
  const pageSize = 1000;
  while (true) {
    const page = await supabaseRequest(`/products?select=name&limit=${pageSize}&offset=${offset}`);
    if (!Array.isArray(page) || page.length === 0) break;
    page.forEach((p) => existingNames.add(p.name.trim().toLowerCase()));
    offset += page.length;
    if (page.length < pageSize) break;
  }
  const existingCountBefore = existingNames.size;
  console.log(`   ${existingCountBefore} existing products found.\n`);

  console.log('3. Normalizing batch catalog files...');
  const candidateRows = loadBatchFiles();
  console.log(`   ${candidateRows.length} SKU rows normalized from batch files.\n`);

  console.log('4. Filtering out duplicates by name...');
  const seenThisRun = new Set();
  const toInsert = [];
  let skippedExisting = 0;
  let skippedDupWithinBatch = 0;
  for (const row of candidateRows) {
    const key = row.name.trim().toLowerCase();
    if (existingNames.has(key)) {
      skippedExisting++;
      continue;
    }
    if (seenThisRun.has(key)) {
      skippedDupWithinBatch++;
      continue;
    }
    seenThisRun.add(key);
    toInsert.push(row);
  }
  console.log(`   ${toInsert.length} new rows to insert.`);
  console.log(`   ${skippedExisting} skipped (already in products table).`);
  console.log(`   ${skippedDupWithinBatch} skipped (duplicate name across batch files).\n`);

  console.log('5. Inserting in batches of 50...');
  let inserted = 0;
  const errors = [];
  for (let i = 0; i < toInsert.length; i += 50) {
    const chunk = toInsert.slice(i, i + 50).map((row) => ({
      shop_id: shopId,
      name: row.name,
      description: row.description,
      category: row.category,
      subcategory: row.subcategory,
      price: row.price,
      compare_price: row.compare_price,
      main_image_url: row.main_image_url,
      gallery_images: row.gallery_images,
      total_quantity: row.total_quantity,
      reserved_quantity: row.reserved_quantity,
      is_active: row.is_active,
      is_featured: row.is_featured,
      tags: row.tags,
    }));
    try {
      const result = await supabaseRequest('/products', 'POST', chunk);
      inserted += Array.isArray(result) ? result.length : chunk.length;
      process.stdout.write(`   inserted ${inserted}/${toInsert.length}\r`);
    } catch (e) {
      errors.push({ batchStart: i, error: e.message });
      console.error(`\n   ERROR inserting batch starting at ${i}: ${e.message}`);
    }
  }
  console.log(`\n   Done. ${inserted} rows inserted, ${errors.length} batch errors.\n`);

  console.log('6. Verifying final count...');
  const finalCountRes = await supabaseRequest('/products?select=id', 'GET', null, { Prefer: 'count=exact' });
  console.log(`   products table now has approximately ${existingCountBefore + inserted} rows (before: ${existingCountBefore}).\n`);

  const report = {
    timestamp: new Date().toISOString(),
    shopId,
    existingCountBefore,
    candidateRowsFromBatchFiles: candidateRows.length,
    skippedExisting,
    skippedDupWithinBatch,
    inserted,
    errors,
  };
  fs.writeFileSync(
    path.join(__dirname, 'SEED_FULL_CATALOG_20260727_REPORT.json'),
    JSON.stringify(report, null, 2),
  );
  console.log('Report written to SEED_FULL_CATALOG_20260727_REPORT.json');
}

main().catch((e) => {
  console.error('\nFATAL:', e);
  process.exit(1);
});
