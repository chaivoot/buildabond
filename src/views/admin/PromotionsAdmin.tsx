'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { baht } from '../../data/format';
import { discountLabel } from '../../lib/discount';
import { isLive, promoDiscount } from '../../lib/promotions';
import type { ComboItem, Promotion } from '../../lib/types';

export interface PickProduct { slug: string; name: string; price: number }
import { removePromotion, savePromotionAction } from '../../server/actions/admin';

const EMPTY: Promotion = {
  id: '', type: 'cart', comboItems: [], name: '', nameEn: '', active: true, startsAt: null, endsAt: null, minSubtotal: 10000, kind: 'percent', value: 10,
  maxDiscount: null, stackable: false, note: '', createdAt: '',
};

/** Bangkok date + time for <input type="datetime-local"> and back. */
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 16) : '');
const fromLocal = (v: string) => (v ? new Date(`${v}:00+07:00`).toISOString() : null);
const showDate = (iso: string) => new Date(iso).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' });

function status(p: Promotion): { label: string; tone: string } {
  if (!p.active) return { label: 'ปิดอยู่', tone: 'tag--sand' };
  const now = Date.now();
  if (p.startsAt && new Date(p.startsAt).getTime() > now) return { label: 'ยังไม่เริ่ม', tone: 'tag--sky' };
  if (p.endsAt && new Date(p.endsAt).getTime() < now) return { label: 'หมดเวลาแล้ว', tone: 'tag--sand' };
  return isLive(p) ? { label: 'กำลังใช้งาน', tone: 'tag--green' } : { label: 'ปิดอยู่', tone: 'tag--sand' };
}

const describe = (p: Promotion) =>
  p.type === 'combo'
    ? `คอมโบ: ${p.comboItems.map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ''}`).join(' + ')} ลด ${discountLabel(p)} ต่อชุด`
    : `ซื้อครบ ${baht(p.minSubtotal)} ลด ${discountLabel(p)}${p.kind === 'percent' && p.maxDiscount ? ` (สูงสุด ${baht(p.maxDiscount)})` : ''}`;

export function PromotionsAdmin({ promotions, products = [] }: { promotions: Promotion[]; products?: PickProduct[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Promotion | null>(null);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const [sample, setSample] = useState(12000);
  const patch = (p: Partial<Promotion>) => setEditing((e) => (e ? { ...e, ...p } : e));
  const setItem = (i: number, p: Partial<ComboItem>) => setEditing((e) => (e ? { ...e, comboItems: e.comboItems.map((x, j) => (j === i ? { ...x, ...p } : x)) } : e));
  const productName = (slug: string) => products.find((x) => x.slug === slug)?.name ?? slug;
  /** Set price from catalogue prices (sizes may differ), for the calculator. */
  const setPrice = (e: Promotion) => e.comboItems.reduce((a, it) => a + (products.find((x) => x.slug === it.slug)?.price ?? 0) * it.qty, 0);

  const save = (p: Promotion, after?: () => void) =>
    start(async () => {
      setError('');
      const res = await savePromotionAction(p).catch((e: Error) => ({ error: e.message }));
      if (res.error) return setError(res.error);
      after?.();
      router.refresh();
    });

  const e = editing;

  return (
    <>
      <div className="admin-head">
        <h1>โปรโมชั่น</h1>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn--primary btn--square" onClick={() => { setError(''); setEditing({ ...EMPTY }); }}>+ โปรซื้อครบยอด</button>
          <button type="button" className="btn btn--primary btn--square" onClick={() => { setError(''); setEditing({ ...EMPTY, type: 'combo', kind: 'amount', value: 300, minSubtotal: 0, comboItems: products.slice(0, 2).map((x) => ({ slug: x.slug, name: x.name, qty: 1 })) }); }}>+ โปรคอมโบ</button>
        </div>
      </div>
      <p className="small" style={{ marginTop: 6 }}>
        ส่วนลดอัตโนมัติ ลูกค้าไม่ต้องใส่โค้ด เมื่อยอดสินค้าในตะกร้าถึงเงื่อนไขในช่วงเวลาที่ตั้งไว้ ระบบลดให้เองและบอกลูกค้าว่า "ซื้อเพิ่มอีก ฿X รับโปร" ·
        ถ้ามีหลายโปรเข้าเงื่อนไข ใช้โปรที่ลดมากที่สุดโปรเดียว · ไม่รวมค่าส่ง
      </p>

      {e && (
        <section className="admin-card" style={{ marginTop: 18 }}>
          <h2>{e.id ? `แก้ไข: ${e.name}` : e.type === 'combo' ? 'สร้างโปรคอมโบ' : 'สร้างโปรซื้อครบยอด'}</h2>
          {e.type === 'combo' && (
            <div className="admin-combo">
              <p className="small" style={{ marginBottom: 8 }}>สินค้าใน 1 ชุด (ขนาดหรือสีไหนก็ได้) · ซื้อครบกี่ชุดก็ลดตามจำนวนชุด</p>
              {e.comboItems.map((it, i) => (
                <div key={i} className="admin-combo__row">
                  <select className="input" value={it.slug} aria-label={`สินค้าชิ้นที่ ${i + 1}`} onChange={(ev) => setItem(i, { slug: ev.target.value, name: productName(ev.target.value) })}>
                    {products.map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}
                  </select>
                  <label>× <input className="input input--sm" type="number" min={1} max={10} value={it.qty} aria-label={`จำนวนชิ้นที่ ${i + 1}`} onChange={(ev) => setItem(i, { qty: Math.max(1, Number(ev.target.value) || 1) })} /></label>
                  {e.comboItems.length > 1 && <button type="button" className="admin-tiers__remove" aria-label={`ลบชิ้นที่ ${i + 1}`} onClick={() => patch({ comboItems: e.comboItems.filter((_, j) => j !== i) })}>✕</button>}
                </div>
              ))}
              <button type="button" className="btn btn--ghost btn--sm" disabled={e.comboItems.length >= 6} onClick={() => patch({ comboItems: [...e.comboItems, { slug: products[0]?.slug ?? '', name: products[0]?.name ?? '', qty: 1 }] })}>+ เพิ่มสินค้าในชุด</button>
            </div>
          )}
          <div className="admin-grid">
            <label className="field" style={{ gridColumn: '1 / -1' }}>ชื่อโปรโมชั่น
              <span className="field__hint">ลูกค้าเห็นชื่อนี้ในตะกร้าและหน้าสินค้า เช่น {e.type === 'combo' ? '"Place Board + Target Box ลด ฿300"' : '"ซื้อครบ 10,000 ลด 10%"'}</span>
              <input className="input" value={e.name} onChange={(ev) => patch({ name: ev.target.value })} />
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>ชื่อภาษาอังกฤษ
              <span className="field__hint">ว่างไว้ = ใช้ชื่อภาษาไทย</span>
              <input className="input" lang="en" value={e.nameEn} onChange={(ev) => patch({ nameEn: ev.target.value })} placeholder="e.g. 10% off orders of ฿10,000+" />
            </label>
            {e.type === 'cart' && (
            <label className="field">ยอดสินค้าขั้นต่ำ (บาท)
                <span className="field__hint">ไม่รวมค่าส่ง · 0 = ทุกออร์เดอร์</span>
                <input className="input" type="number" min={0} step={100} value={e.minSubtotal} onChange={(ev) => patch({ minSubtotal: Number(ev.target.value) })} />
              </label>
            )}
            <label className="field">ประเภทส่วนลด
              <span className="field__hint">ลดเป็น % หรือเป็นบาท</span>
              <select className="input" value={e.kind} onChange={(ev) => patch({ kind: ev.target.value as Promotion['kind'] })}>
                <option value="percent">ลดเป็น %</option>
                <option value="amount">ลดเป็นบาท</option>
              </select>
            </label>
            <label className="field">{e.kind === 'percent' ? 'ลดกี่ %' : 'ลดกี่บาท'}{e.type === 'combo' ? ' ต่อชุด' : ''}
              <span className="field__hint">{e.kind === 'percent' ? (e.type === 'combo' ? '% ของราคาสินค้าในชุด' : '1-100 ปัดเศษลง') : 'ไม่เกินยอดสินค้า'}</span>
              <input className="input" type="number" min={1} max={e.kind === 'percent' ? 100 : undefined} value={e.value} onChange={(ev) => patch({ value: Number(ev.target.value) })} />
            </label>
            {e.kind === 'percent' && (
              <label className="field">ลดสูงสุด (บาท)
                <span className="field__hint">ว่างไว้ = ไม่จำกัด</span>
                <input className="input" type="number" min={1} value={e.maxDiscount ?? ''} placeholder="ไม่จำกัด" onChange={(ev) => patch({ maxDiscount: ev.target.value === '' ? null : Number(ev.target.value) })} />
              </label>
            )}
            <label className="field">เริ่ม
              <span className="field__hint">เวลาไทย · ว่างไว้ = เริ่มทันที</span>
              <input className="input" type="datetime-local" value={toLocal(e.startsAt)} onChange={(ev) => patch({ startsAt: fromLocal(ev.target.value) })} />
            </label>
            <label className="field">สิ้นสุด
              <span className="field__hint">เวลาไทย · ว่างไว้ = ไม่มีวันหมด</span>
              <input className="input" type="datetime-local" value={toLocal(e.endsAt)} onChange={(ev) => patch({ endsAt: fromLocal(ev.target.value) })} />
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>บันทึกถึงตัวเอง
              <span className="field__hint">ลูกค้าไม่เห็น</span>
              <input className="input" value={e.note} onChange={(ev) => patch({ note: ev.target.value })} />
            </label>
          </div>
          <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <label className="admin-check"><input type="checkbox" checked={e.stackable} onChange={(ev) => patch({ stackable: ev.target.checked })} />ใช้ร่วมกับโค้ดส่วนลดได้ (ลดโปรก่อน แล้วลดโค้ดจากยอดที่เหลือ) · ไม่ติ๊ก = ลูกค้าได้อันที่ลดมากกว่า</label>
            <label className="admin-check"><input type="checkbox" checked={e.active} onChange={(ev) => patch({ active: ev.target.checked })} />เปิดใช้งาน</label>
          </div>
          {e.type === 'combo' ? (
            <p className="admin-commission__try">
              ราคาชุด (ราคาเริ่มต้น) {baht(setPrice(e))} → ลด <strong>{baht(e.kind === 'percent' ? Math.min(e.maxDiscount ?? Infinity, Math.floor((setPrice(e) * e.value) / 100)) : e.value)}</strong> ต่อชุด
            </p>
          ) : (
          <p className="admin-commission__try">
              ทดลองคิด: ยอดสินค้า{' '}
              <input className="input input--sm" type="number" min={0} step={500} value={sample} onChange={(ev) => setSample(Number(ev.target.value))} aria-label="ยอดทดลอง" />
              {' '}→ ลด <strong>{baht(promoDiscount(e, sample))}</strong>
            </p>
          )}
          <div style={{ marginTop: 12, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="btn btn--primary btn--square" disabled={pending} onClick={() => save(e, () => setEditing(null))}>
              {pending ? 'กำลังบันทึก…' : e.id ? 'บันทึก' : 'สร้างโปรโมชั่น'}
            </button>
            <button type="button" className="btn btn--ghost btn--square" onClick={() => setEditing(null)}>ยกเลิก</button>
            {error && <span role="alert" className="admin-note admin-note--warn" style={{ padding: '8px 12px' }}>{error}</span>}
            {e.id && (
              <button type="button" className="btn btn--square btn--danger" style={{ marginLeft: 'auto', fontSize: 14 }} disabled={pending}
                onClick={() => { if (confirm(`ลบโปรโมชั่น "${e.name}"? ออร์เดอร์ที่ได้โปรนี้ไปแล้วยังเก็บชื่อและส่วนลดไว้`)) start(async () => { await removePromotion(e.id); setEditing(null); router.refresh(); }); }}>
                ลบโปรโมชั่น
              </button>
            )}
          </div>
        </section>
      )}

      <div className="admin__table-wrap" style={{ marginTop: 18 }}>
        <table className="admin__table">
          <thead><tr><th>โปรโมชั่น</th><th>เงื่อนไข</th><th>ช่วงเวลา</th><th>ใช้กับโค้ด</th><th>สถานะ</th><th /></tr></thead>
          <tbody>
            {promotions.length === 0 && (
              <tr><td colSpan={6} style={{ padding: 28, textAlign: 'center' }} className="muted">ยังไม่มีโปรโมชั่น</td></tr>
            )}
            {promotions.map((p) => {
              const st = status(p);
              return (
                <tr key={p.id}>
                  <td><span className="strong">{p.name}</span>{p.note && <><br /><span className="small">{p.note}</span></>}</td>
                  <td className="small">{describe(p)}</td>
                  <td className="small">{p.startsAt ? showDate(p.startsAt) : 'ตอนนี้'} – {p.endsAt ? showDate(p.endsAt) : 'ไม่มีกำหนด'}</td>
                  <td className="small">{p.stackable ? 'ได้' : 'ไม่ได้'}</td>
                  <td>
                    <label className="admin-check" style={{ gap: 6 }}>
                      <input type="checkbox" checked={p.active} disabled={pending} aria-label={`เปิดใช้งาน ${p.name}`} onChange={(ev) => save({ ...p, active: ev.target.checked })} />
                      <span className={`tag ${st.tone}`}>{st.label}</span>
                    </label>
                  </td>
                  <td style={{ textAlign: 'right' }}><button type="button" className="text-btn text-btn--link" style={{ minHeight: 44 }} onClick={() => { setError(''); setEditing({ ...p }); }}>แก้ไข</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
