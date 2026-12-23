import { CATALOG } from '../data/catalog';
import type { ProductDetail, ProductText } from '../lib/types';
import { SEED_EN, SEED_PRODUCTS, SEED_SETTINGS } from '../data/seed';

/**
 * Tiny SQL layer.
 * - With DATABASE_URL (set by the Neon integration on Vercel) it talks to Neon Postgres.
 * - Without it, it falls back to an in-memory Postgres (PGlite) so local dev and builds
 *   work out of the box. That fallback is NOT persistent; the admin shows a warning.
 * Tables are created and seeded with demo content automatically on first use.
 */
interface Driver {
  query: <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;
  persistent: boolean;
}

const databaseUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || '';

/**
 * Prices, SKUs and magnet counts come from the price list and always apply. Sizes, photos and colour photos only
 * fill in what the owner hasn't set: photos replace the gallery only while it still holds the design file's
 * placeholders (/images/*.jpg), so anything uploaded in the admin is kept.
 */
export async function applyCatalog(d: Driver) {
  const legacy = (src: unknown) => typeof src === 'string' && (src === '' || /^\/images\/[^/]+$/.test(src));
  const rows = await d.query<{ slug: string; img: string; detail: ProductDetail; en: ProductText; th: string }>(`SELECT slug, img, detail, en, th FROM products`);
  for (const r of rows) {
    const u = CATALOG[r.slug];
    if (!u) continue;
    const detail = { ...(r.detail ?? {}) };
    if (u.sizes && !detail.sizes?.length) detail.sizes = u.sizes;
    const photosUntouched = legacy(r.img) && (detail.gallery ?? []).every((g) => legacy(g.src));
    if (u.gallery && photosUntouched) detail.gallery = u.gallery.map(({ src, alt }) => ({ src, alt }));
    if (u.colorImages && !Object.keys(detail.colorImages ?? {}).length) detail.colorImages = u.colorImages;
    const en = { ...(r.en ?? {}) };
    if (u.priceLabelEn) en.priceLabel = u.priceLabelEn;
    if (u.desc) en.desc = u.desc;
    if (u.gallery && photosUntouched) en.galleryAlts = u.gallery.map((g) => g.altEn);
    await d.query(
      `UPDATE products SET price = $2, price_label = $3, th = $4, sku = COALESCE($5, sku), magnet_count = COALESCE($6, magnet_count),
         img = $7, cover = COALESCE($8, cover), detail = $9, en = $10 WHERE slug = $1`,
      [r.slug, u.price, u.priceLabel, u.th ?? r.th, u.sku ?? null, u.magnetCount ?? null,
        photosUntouched && u.img ? u.img : r.img, photosUntouched && u.cover !== undefined ? u.cover : null, json(detail), json(en)],
    );
  }
}

const PLACE_BOARD_SAMPLE_VIDEO = 'https://www.youtube.com/shorts/cVXWdC-6DV4';

export const isPersistent = () => databaseUrl() !== '';

async function connect(): Promise<Driver> {
  const url = databaseUrl();
  if (url) {
    const { neon } = await import('@neondatabase/serverless');
    const sql = neon(url);
    return {
      persistent: true,
      query: async <T,>(text: string, params: unknown[] = []) => (await sql.query(text, params)) as T[],
    };
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const pg = new PGlite();
  return {
    persistent: false,
    query: async <T,>(text: string, params: unknown[] = []) => (await pg.query<T>(text, params)).rows,
  };
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS settings (key text PRIMARY KEY, value jsonb NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS products (
    slug text PRIMARY KEY,
    sort integer NOT NULL DEFAULT 0,
    cat text NOT NULL,
    name text NOT NULL,
    th text NOT NULL DEFAULT '',
    price_label text NOT NULL DEFAULT '',
    price integer NOT NULL DEFAULT 0,
    kg real NOT NULL DEFAULT 0,
    img text NOT NULL DEFAULT '',
    cover boolean NOT NULL DEFAULT false,
    badge text NOT NULL DEFAULT '',
    coming_soon boolean NOT NULL DEFAULT false,
    custom boolean NOT NULL DEFAULT false,
    colors jsonb NOT NULL DEFAULT '[]',
    colors_label text NOT NULL DEFAULT '',
    swatches_label text NOT NULL DEFAULT '',
    magnets boolean NOT NULL DEFAULT false,
    sku text NOT NULL DEFAULT '',
    stock text NOT NULL DEFAULT 'ready',
    visible boolean NOT NULL DEFAULT true,
    detail jsonb NOT NULL DEFAULT '{}',
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id text PRIMARY KEY,
    access_key text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    name text NOT NULL,
    phone text NOT NULL,
    address text NOT NULL DEFAULT '',
    note text NOT NULL DEFAULT '',
    items jsonb NOT NULL,
    subtotal integer NOT NULL,
    shipping integer NOT NULL,
    total integer NOT NULL,
    kg real NOT NULL,
    status text NOT NULL,
    slip_url text NOT NULL DEFAULT '',
    slip_at timestamptz,
    confirmed_at timestamptz,
    shipped_at timestamptz,
    carrier text NOT NULL DEFAULT '',
    tracking text NOT NULL DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS requests (
    id text PRIMARY KEY,
    kind text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    status text NOT NULL DEFAULT 'ใหม่',
    name text NOT NULL DEFAULT '',
    contact text NOT NULL DEFAULT '',
    data jsonb NOT NULL DEFAULT '{}'
  )`,
  `CREATE SEQUENCE IF NOT EXISTS order_seq START 43`,
  `CREATE TABLE IF NOT EXISTS discount_codes (
    code text PRIMARY KEY,
    kind text NOT NULL DEFAULT 'percent',
    value integer NOT NULL,
    active boolean NOT NULL DEFAULT true,
    min_subtotal integer NOT NULL DEFAULT 0,
    max_uses integer,
    used_count integer NOT NULL DEFAULT 0,
    expires_at timestamptz,
    note text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_code text NOT NULL DEFAULT ''`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount integer NOT NULL DEFAULT 0`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS lang text NOT NULL DEFAULT 'th'`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'web'`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS promo_name text NOT NULL DEFAULT ''`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS promo_discount integer NOT NULL DEFAULT 0`,
  `CREATE TABLE IF NOT EXISTS articles (
    id text PRIMARY KEY,
    section text NOT NULL,
    slug text NOT NULL UNIQUE,
    title text NOT NULL,
    title_en text NOT NULL DEFAULT '',
    excerpt text NOT NULL DEFAULT '',
    excerpt_en text NOT NULL DEFAULT '',
    cover text NOT NULL DEFAULT '',
    body text NOT NULL DEFAULT '',
    body_en text NOT NULL DEFAULT '',
    published boolean NOT NULL DEFAULT false,
    published_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS promotions (
    id text PRIMARY KEY,
    name text NOT NULL,
    name_en text NOT NULL DEFAULT '',
    active boolean NOT NULL DEFAULT true,
    starts_at timestamptz,
    ends_at timestamptz,
    min_subtotal integer NOT NULL DEFAULT 0,
    kind text NOT NULL DEFAULT 'percent',
    value integer NOT NULL,
    max_discount integer,
    stackable boolean NOT NULL DEFAULT false,
    note text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE promotions ADD COLUMN IF NOT EXISTS type text NOT NULL DEFAULT 'cart'`,
  `ALTER TABLE promotions ADD COLUMN IF NOT EXISTS combo_items jsonb NOT NULL DEFAULT '[]'`,
  `CREATE TABLE IF NOT EXISTS stock_levels (
    slug text NOT NULL,
    variant text NOT NULL,
    qty integer NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (slug, variant)
  )`,
  `CREATE TABLE IF NOT EXISTS stock_log (
    id serial PRIMARY KEY,
    at timestamptz NOT NULL DEFAULT now(),
    slug text NOT NULL,
    variant text NOT NULL,
    change integer NOT NULL,
    qty_after integer,
    reason text NOT NULL,
    order_id text
  )`,
  `CREATE TABLE IF NOT EXISTS email_log (
    id serial PRIMARY KEY,
    at timestamptz NOT NULL DEFAULT now(),
    to_addr text NOT NULL DEFAULT '',
    subject text NOT NULL DEFAULT '',
    status text NOT NULL,
    detail text NOT NULL DEFAULT ''
  )`,
  `ALTER TABLE discount_codes ADD COLUMN IF NOT EXISTS affiliate text NOT NULL DEFAULT ''`,
  `ALTER TABLE discount_codes ADD COLUMN IF NOT EXISTS commission_percent real NOT NULL DEFAULT 0`,
  `ALTER TABLE discount_codes ADD COLUMN IF NOT EXISTS commission_tiers jsonb NOT NULL DEFAULT '[]'`,
  `ALTER TABLE discount_codes ADD COLUMN IF NOT EXISTS commission_tier_mode text NOT NULL DEFAULT 'whole'`,
  `ALTER TABLE discount_codes ADD COLUMN IF NOT EXISTS partner_key text NOT NULL DEFAULT ''`,
  `CREATE INDEX IF NOT EXISTS orders_discount_code ON orders (discount_code) WHERE discount_code <> ''`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS en jsonb NOT NULL DEFAULT '{}'`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS email text NOT NULL DEFAULT ''`,
  `CREATE TABLE IF NOT EXISTS customers (
    id text PRIMARY KEY,
    email text NOT NULL UNIQUE,
    phone text NOT NULL UNIQUE,
    name text NOT NULL DEFAULT '',
    street text NOT NULL DEFAULT '',
    subdistrict text NOT NULL DEFAULT '',
    district text NOT NULL DEFAULT '',
    province text NOT NULL DEFAULT '',
    postcode text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS lookup_attempts (ip text NOT NULL, at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS lookup_attempts_ip_at ON lookup_attempts (ip, at)`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS magnet_count integer NOT NULL DEFAULT 0`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_id text`,
  `CREATE INDEX IF NOT EXISTS orders_customer_id ON orders (customer_id)`,
  `CREATE TABLE IF NOT EXISTS customer_events (
    id text PRIMARY KEY,
    customer_id text NOT NULL,
    at timestamptz NOT NULL DEFAULT now(),
    kind text NOT NULL,
    old_value text NOT NULL DEFAULT '',
    new_value text NOT NULL DEFAULT '',
    order_id text
  )`,
  `CREATE INDEX IF NOT EXISTS customer_events_customer ON customer_events (customer_id, at)`,
];

const json = (v: unknown) => JSON.stringify(v);

/**
 * Copy fixes for databases seeded by an earlier version.
 * Each only applies while the text is still the old seed value, so admin edits are never overwritten.
 */
const CONTENT_FIXES: [slug: string, from: string, to: string][] = [
  ['target-box', 'กล่องยืน สูง 6 / 10 cm', 'สูง 6 / 10 cm'],
  ['slant-box', 'ฐานเอียง 15° / 20°', 'มุมเอียง 15° / 20°'],
];

/** Links unlinked orders to customers by email or phone, and gives each customer a "created" history entry. */
async function linkOrders(d: Driver) {
  await d.query(
    `UPDATE orders o SET customer_id = c.id FROM customers c
     WHERE o.customer_id IS NULL
       AND ((o.email <> '' AND lower(o.email) = c.email) OR regexp_replace(o.phone, '[^0-9]', '', 'g') = c.phone)`,
  );
  // A customer dates from their first order, even when the order is older than the customer record.
  await d.query(
    `UPDATE customers c SET created_at = o.first FROM (SELECT customer_id, min(created_at) AS first FROM orders GROUP BY customer_id) o
     WHERE o.customer_id = c.id AND o.first < c.created_at`,
  );
  await d.query(
    `INSERT INTO customer_events (id, customer_id, at, kind, new_value)
     SELECT 'created-' || c.id, c.id, c.created_at, 'created', c.name FROM customers c
     ON CONFLICT (id) DO UPDATE SET at = LEAST(customer_events.at, EXCLUDED.at)`,
  );
}

async function normalizeSavedPhones(d: Driver) {
  const { formatPhone, isThaiPhone, normalizePhone } = await import('../lib/phone');
  for (const o of await d.query<{ id: string; phone: string }>(`SELECT id, phone FROM orders`)) {
    const fixed = isThaiPhone(o.phone) ? formatPhone(o.phone) : o.phone;
    if (fixed !== o.phone) await d.query(`UPDATE orders SET phone = $2 WHERE id = $1`, [o.id, fixed]);
  }
  for (const c of await d.query<{ id: string; phone: string }>(`SELECT id, phone FROM customers`)) {
    const fixed = normalizePhone(c.phone);
    if (fixed !== c.phone) {
      // Skip if another customer already has this number (unique); the admin can merge by hand.
      await d.query(`UPDATE customers SET phone = $2 WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM customers WHERE phone = $2)`, [c.id, fixed]);
    }
  }
}

/** Runs `fn` once per database, the first time a server sees the marker missing. */
async function once(d: Driver, marker: string, fn: () => Promise<void>) {
  const claimed = await d.query(`INSERT INTO settings (key, value) VALUES ($1, 'true') ON CONFLICT (key) DO NOTHING RETURNING key`, [marker]);
  if (claimed.length) await fn();
}

async function migrate(d: Driver) {
  for (const stmt of SCHEMA) await d.query(stmt);
  await once(d, 'migration:names-1', async () => {
    for (const [slug, from, to] of CONTENT_FIXES) {
      await d.query(`UPDATE products SET th = $3 WHERE slug = $1 AND th = $2`, [slug, from, to]);
    }
  });
  // Link orders placed before customer history existed, by email or phone.
  await once(d, 'migration:customer-links-1', () => linkOrders(d));
  // Phone numbers saved before they were normalised (e.g. "+660818890911"): store them as 081-234-5678 / digits.
  await once(d, 'migration:phones-1', () => normalizeSavedPhones(d));
  // Target Box and Slant Box take magnets too (as an optional add-on, like Place Board).
  await once(d, 'migration:magnets-1', async () => {
    await d.query(`UPDATE products SET magnets = true WHERE slug IN ('target-box', 'slant-box')`);
  });
  // Magnets became a fixed count per product (the customer only chooses yes/no). Starting counts; edit in the admin.
  await once(d, 'migration:magnet-count-1', async () => {
    for (const [slug, n] of [['place-board', 4], ['target-box', 2], ['slant-box', 2]] as const) {
      await d.query(`UPDATE products SET magnet_count = $2 WHERE slug = $1 AND magnet_count = 0`, [slug, n]);
    }
  });
  // Remove the demo orders, requests and customer that earlier versions seeded (before going live).
  // Demo orders are the only ones with access_key 'demo'; real orders get a random key.
  await once(d, 'migration:remove-demo-1', async () => {
    await d.query(`DELETE FROM orders WHERE access_key = 'demo'`);
    await d.query(`DELETE FROM requests WHERE id IN ('req-demo-1', 'req-demo-2')`);
    await d.query(`UPDATE orders SET customer_id = NULL WHERE customer_id = 'cust-demo-1'`);
    await d.query(`DELETE FROM customer_events WHERE customer_id = 'cust-demo-1'`);
    await d.query(`DELETE FROM customers WHERE id = 'cust-demo-1'`);
  });
  // Replace the "[to be confirmed]" placeholders from the design with live tokens (see lib/productTokens.ts).
  await once(d, 'migration:placeholders-1', async () => {
    const swap: [string, string][] = [
      ['แม่เหล็กราคาชิ้นละ ฿100 ฐานที่จะใช้คู่กันต้องสั่งแม่เหล็กด้วย จำนวนที่แนะนำ [ระบุจำนวน]', 'Place Board ใช้แม่เหล็ก {magnets} ชิ้น ติดใต้แผ่น เลือกเพิ่มได้ตอนใส่ตะกร้า ส่วน Target Box และ Slant Box ที่จะใช้คู่กันก็เลือกเพิ่มแม่เหล็กได้เช่นกัน แม่เหล็กราคาชิ้นละ {magnetPrice}'],
      ['Magnets are ฿100 each. The base you pair it with needs magnets too. Recommended number: [number].', 'The Place Board uses {magnets} magnets fitted underneath; add them when you put it in your cart. Target Box and Slant Box can have magnets added too. Magnets are {magnetPrice} each.'],
      ['[ระบุน้ำหนัก]', '{kg}'],
      ['[weight]', '{kg}'],
    ];
    for (const col of ['detail', 'en']) {
      for (const [from, to] of swap) {
        // Text replace inside the JSON; JSON.stringify escapes the strings the same way Postgres stores them.
        await d.query(
          `UPDATE products SET ${col} = replace(${col}::text, $1, $2)::jsonb WHERE ${col}::text LIKE '%' || $1 || '%'`,
          [JSON.stringify(from).slice(1, -1), JSON.stringify(to).slice(1, -1)],
        );
      }
    }
  });
  // English copy for products seeded before the site was bilingual (only where none has been entered).
  // Sample clip on the Place Board so the video gallery has something to show; the owner can change it in the admin.
  await once(d, 'migration:video-sample-1', async () => {
    await d.query(
      `UPDATE products SET detail = jsonb_set(detail, '{videos}', $2::jsonb) WHERE slug = $1 AND NOT (detail ? 'videos')`,
      ['place-board', JSON.stringify([PLACE_BOARD_SAMPLE_VIDEO])],
    );
  });
  // Owner's price list, sizes and real product photos (src/data/catalog.ts).
  await once(d, 'migration:catalog-2', () => applyCatalog(d));
  // First discount code, asked for by the owner: MOMMAM, 5% off.
  await once(d, 'migration:discount-mommam-1', async () => {
    await d.query(`INSERT INTO discount_codes (code, kind, value, note) VALUES ('MOMMAM', 'percent', 5, 'โค้ดแรกของร้าน') ON CONFLICT (code) DO NOTHING`);
  });
  // Partner shop dogsanook.com: 5% off for its customers, 10% commission. Left alone if it already exists.
  await once(d, 'migration:discount-dogsanook-1', async () => {
    await d.query(
      `INSERT INTO discount_codes (code, kind, value, note, affiliate, commission_percent) VALUES ('DOGSANOOK', 'percent', 5, 'ลิงก์จากเว็บ dogsanook.com (?ref=DOGSANOOK)', 'หมาสนุก dogsanook.com', 10) ON CONFLICT (code) DO NOTHING`,
    );
  });
  // Partner FORCEFREE: 5% off for customers + 5% commission (10% in all). Left alone if it already exists.
  await once(d, 'migration:discount-forcefree-1', async () => {
    await d.query(
      `INSERT INTO discount_codes (code, kind, value, note, affiliate, commission_percent) VALUES ('FORCEFREE', 'percent', 5, 'Partner: ลูกค้าลด 5% + ค่าคอม 5% (รวม 10%)', 'FORCEFREE', 5) ON CONFLICT (code) DO NOTHING`,
    );
  });
  await once(d, 'migration:en-1', async () => {
    for (const [slug, en] of Object.entries(SEED_EN)) {
      await d.query(`UPDATE products SET en = $2 WHERE slug = $1 AND en = '{}'::jsonb`, [slug, json(en)]);
    }
  });

  // Seed exactly once: whoever inserts the marker row does the seeding.
  const claimed = await d.query(`INSERT INTO settings (key, value) VALUES ('seeded', 'true') ON CONFLICT (key) DO NOTHING RETURNING key`);
  if (claimed.length === 0) return;
  // A fresh database gets the current seed, so the one-off content migrations don't apply.
  await d.query(`INSERT INTO settings (key, value) VALUES ('migration:names-1', 'true'), ('migration:en-1', 'true') ON CONFLICT (key) DO NOTHING`);

  await d.query(`INSERT INTO settings (key, value) VALUES ('shop', $1) ON CONFLICT (key) DO NOTHING`, [json(SEED_SETTINGS)]);
  for (const p of SEED_PRODUCTS) {
    await d.query(
      `INSERT INTO products (slug, sort, cat, name, th, price_label, price, kg, img, cover, badge, coming_soon, custom, colors,
        colors_label, swatches_label, magnets, sku, stock, visible, detail, en, magnet_count)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23) ON CONFLICT (slug) DO NOTHING`,
      [p.slug, p.sort, p.cat, p.name, p.th, p.priceLabel, p.price, p.kg, p.img, p.cover, p.badge, p.comingSoon, p.custom, json(p.colors),
        p.colorsLabel, p.swatchesLabel, p.magnets, p.sku, p.stock, p.visible, json(p.detail), json(p.en), p.magnetCount],
    );
  }
}

// Kept on globalThis: Next.js may load this module more than once in a single server process
// (pages and server actions are bundled separately), and the in-memory fallback must be shared.
const g = globalThis as typeof globalThis & { __bbDb?: Promise<Driver> | null };

function driver(): Promise<Driver> {
  g.__bbDb ??= connect()
    .then(async (d) => {
      await migrate(d);
      return d;
    })
    .catch((err) => {
      g.__bbDb = null; // retry on the next request
      throw err;
    });
  return g.__bbDb;
}

/** Run a parameterised query and return the rows. */
export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await driver()).query<T>(text, params);
}

export { json as toJson };
