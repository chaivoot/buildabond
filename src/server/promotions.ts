import type { LivePromotion } from '../lib/promotions';
import type { ComboItem, DiscountKind, Promotion } from '../lib/types';
import { sql } from './db';

interface Row {
  id: string; type: string | null; combo_items: ComboItem[] | null; name: string; name_en: string; active: boolean; starts_at: string | Date | null; ends_at: string | Date | null; min_subtotal: number;
  kind: string; value: number; max_discount: number | null; stackable: boolean; note: string; created_at: string | Date;
}
const iso = (v: string | Date | null) => (v ? new Date(v).toISOString() : null);
const fromRow = (r: Row): Promotion => ({
  id: r.id, type: r.type === 'combo' ? 'combo' : 'cart', comboItems: r.combo_items ?? [], name: r.name, nameEn: r.name_en, active: r.active, startsAt: iso(r.starts_at), endsAt: iso(r.ends_at), minSubtotal: Number(r.min_subtotal),
  kind: r.kind as DiscountKind, value: Number(r.value), maxDiscount: r.max_discount === null ? null : Number(r.max_discount), stackable: r.stackable,
  note: r.note, createdAt: new Date(r.created_at).toISOString(),
});

export async function listPromotions(): Promise<Promotion[]> {
  return (await sql<Row>(`SELECT * FROM promotions ORDER BY created_at DESC`)).map(fromRow);
}

/** Switched-on promotions that haven't ended, for the storefront (start dates are checked where they're used). */
export async function listShopPromotions(): Promise<LivePromotion[]> {
  const rows = await sql<Row>(`SELECT * FROM promotions WHERE active AND (ends_at IS NULL OR ends_at >= now()) ORDER BY min_subtotal`);
  return rows.map(fromRow).map(({ id, type, comboItems, name, nameEn, startsAt, endsAt, minSubtotal, kind, value, maxDiscount, stackable }) => ({ id, type, comboItems, name, nameEn, startsAt, endsAt, minSubtotal, kind, value, maxDiscount, stackable }));
}

export async function savePromotion(p: Promotion): Promise<void> {
  await sql(
    `INSERT INTO promotions (id, name, name_en, active, starts_at, ends_at, min_subtotal, kind, value, max_discount, stackable, note, type, combo_items)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
     ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, name_en = EXCLUDED.name_en, active = EXCLUDED.active, starts_at = EXCLUDED.starts_at,
       ends_at = EXCLUDED.ends_at, min_subtotal = EXCLUDED.min_subtotal, kind = EXCLUDED.kind, value = EXCLUDED.value, max_discount = EXCLUDED.max_discount,
       stackable = EXCLUDED.stackable, note = EXCLUDED.note, type = EXCLUDED.type, combo_items = EXCLUDED.combo_items`,
    [p.id, p.name, p.nameEn, p.active, p.startsAt, p.endsAt, p.minSubtotal, p.kind, p.value, p.maxDiscount, p.stackable, p.note, p.type, JSON.stringify(p.comboItems ?? [])],
  );
}

export async function deletePromotion(id: string): Promise<void> {
  await sql(`DELETE FROM promotions WHERE id = $1`, [id]);
}
