'use client';

import { useState, useTransition } from 'react';
import { promptPayPayload } from '../../lib/promptpay';
import { tierRange } from '../../lib/shipping';
import type { ShopSettings } from '../../lib/types';
import { sendTestEmail, updateSettings } from '../../server/actions/admin';
import type { EmailLogRow } from '../../server/email';
import { thaiDateTime } from '../../lib/dates';

export function SettingsAdmin({ settings, emailOn, emailLog }: { settings: ShopSettings; emailOn: boolean; emailLog: EmailLogRow[] }) {
  const [s, setS] = useState(settings);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [testTo, setTestTo] = useState(settings.shopEmail);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [pending, start] = useTransition();

  const patch = (p: Partial<ShopSettings>) => { setS((x) => ({ ...x, ...p })); setSaved(false); setDirty(true); };
  /** Adds a top band: the current open-ended band gets an upper limit (10 kg, or 5 kg more), the new one is "and up". */
  const addTier = () => {
    const tiers = s.shipping;
    const last = tiers[tiers.length - 1];
    const lo = tiers.length > 1 ? tiers[tiers.length - 2].upToKg ?? 0 : 0;
    const cut = lo < 10 ? 10 : lo + 5;
    patch({ shipping: [...tiers.slice(0, -1), { ...last, upToKg: cut }, { upToKg: null, fee: last.fee }] });
  };
  /** Removes a band; removing the last one makes the one before it open-ended. */
  const removeTier = (i: number) => {
    const next = s.shipping.filter((_, j) => j !== i);
    patch({ shipping: next.map((t, j) => (j === next.length - 1 ? { ...t, upToKg: null } : t)) });
  };
  const setTier = (i: number, k: 'upToKg' | 'fee', v: number) =>
    patch({ shipping: s.shipping.map((t, j) => (j === i ? { ...t, [k]: v } : t)) });
  const promptpayValid = !s.promptpay || promptPayPayload(s.promptpay) !== null;

  const save = () => {
    setError('');
    if (!promptpayValid) return setError('พร้อมเพย์ต้องเป็นเบอร์มือถือ 10 หลัก หรือเลขบัตรประชาชน / เลขผู้เสียภาษี 13 หลัก');
    start(async () => {
      const res = await updateSettings(s).catch((e: Error) => ({ error: e.message }));
      if (res.error) setError(res.error);
      else { setSaved(true); setDirty(false); }
    });
  };

  return (
    <>
      <div className="admin-head"><h1>ตั้งค่าร้าน</h1></div>
      <div className="stack" style={{ marginTop: 18, gap: 18, maxWidth: 860 }}>
        <section className="admin-card">
          <h2>อีเมล</h2>
          <p className={`admin-note ${emailOn ? 'admin-note--ok' : 'admin-note--warn'}`} style={{ marginBottom: 14 }}>
            {emailOn
              ? 'เชื่อม Resend แล้ว: ระบบส่งอีเมลยืนยันให้ลูกค้า (ได้รับคำสั่งซื้อ · ยืนยันการชำระ · จัดส่งแล้ว) และแจ้งเตือนร้าน (ออร์เดอร์ใหม่ · ลูกค้าส่งสลิป) อัตโนมัติ'
              : 'ยังไม่ได้เชื่อม Resend: ยังไม่ส่งอีเมล ใส่ RESEND_API_KEY ใน Vercel → Settings → Environment Variables แล้ว Redeploy'}
          </p>
          <div className="admin-grid">
            <label className="field">
              อีเมลร้าน
              <span className="field__hint">รับแจ้งเตือนออร์เดอร์ใหม่และสลิป และเป็นอีเมลที่ลูกค้ากดตอบกลับถึง</span>
              <input className="input" type="email" value={s.shopEmail} onChange={(e) => patch({ shopEmail: e.target.value.trim() })} placeholder="shop@example.com" />
            </label>
          </div>

          <div className="admin-email-test">
            <label className="field" style={{ flex: '1 1 260px' }}>
              ส่งอีเมลทดสอบไปที่
              <input className="input" type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
            </label>
            <button
              type="button"
              className="btn btn--ghost btn--square"
              disabled={testing || !testTo}
              onClick={async () => {
                setTesting(true);
                setTestResult(null);
                setTestResult(await sendTestEmail(testTo).catch((e: Error) => ({ ok: false, message: e.message })));
                setTesting(false);
              }}
            >
              {testing ? 'กำลังส่ง…' : 'ส่งอีเมลทดสอบ'}
            </button>
          </div>
          {testResult && (
            <p role="status" className={`admin-note ${testResult.ok ? 'admin-note--ok' : 'admin-note--warn'}`} style={{ marginTop: 10, overflowWrap: 'anywhere' }}>
              {testResult.ok ? '✓ ' : '✕ ส่งไม่สำเร็จ: '}{testResult.message}
            </p>
          )}

          <details style={{ marginTop: 16 }} open={emailLog.some((r) => r.status !== 'sent')}>
            <summary className="strong" style={{ fontSize: 14, cursor: 'pointer' }}>ประวัติการส่งอีเมลล่าสุด ({emailLog.length})</summary>
            {emailLog.length === 0 ? (
              <p className="small" style={{ marginTop: 8 }}>ยังไม่มีการส่งอีเมล</p>
            ) : (
              <ul className="admin-email-log">
                {emailLog.map((r, i) => (
                  <li key={i}>
                    <span className={`tag ${r.status === 'sent' ? 'tag--green' : r.status === 'failed' ? 'tag--orange' : 'tag--sand'}`}>
                      {r.status === 'sent' ? 'ส่งแล้ว' : r.status === 'failed' ? 'ไม่สำเร็จ' : 'ข้าม'}
                    </span>
                    <span className="small">{thaiDateTime(r.at)}</span>
                    <span>{r.to || '—'}</span>
                    <span className="small" style={{ flexBasis: '100%' }}>{r.subject}</span>
                    {r.status !== 'sent' && r.detail && <span className="small" style={{ flexBasis: '100%', color: '#8e1f0b', overflowWrap: 'anywhere' }}>{r.detail}</span>}
                  </li>
                ))}
              </ul>
            )}
          </details>
        </section>

        <section className="admin-card">
          <h2>การรับเงิน</h2>
          <div className="admin-grid">
            <label className="field">ธนาคาร<input className="input" value={s.bank.name} onChange={(e) => patch({ bank: { ...s.bank, name: e.target.value } })} /></label>
            <label className="field">ชื่อธนาคาร (ภาษาอังกฤษ)<input className="input" value={s.bank.nameEn ?? ''} onChange={(e) => patch({ bank: { ...s.bank, nameEn: e.target.value } })} placeholder="Krungthai Bank (KTB)" /></label>
            <label className="field">เลขบัญชี<input className="input" value={s.bank.number} onChange={(e) => patch({ bank: { ...s.bank, number: e.target.value } })} /></label>
            <label className="field">ชื่อบัญชี<input className="input" value={s.bank.holder} onChange={(e) => patch({ bank: { ...s.bank, holder: e.target.value } })} /></label>
            <label className="field">
              พร้อมเพย์
              <span className="field__hint">เบอร์มือถือหรือเลข 13 หลัก ระบบจะสร้าง QR ตามยอดของแต่ละออร์เดอร์ ว่างไว้ = ไม่แสดง QR</span>
              <input className="input" inputMode="numeric" value={s.promptpay} onChange={(e) => patch({ promptpay: e.target.value })} aria-invalid={!promptpayValid} />
            </label>
          </div>
        </section>

        <section className="admin-card">
          <h2>ค่าส่งตามน้ำหนักรวม</h2>
          <table className="admin__table" style={{ minWidth: 0 }}>
            <thead>
              <tr><th scope="col">ช่วงน้ำหนัก</th><th scope="col">ไม่เกิน (กก.)</th><th scope="col">ค่าส่ง (บาท)</th><th scope="col"><span className="visually-hidden">ลบ</span></th></tr>
            </thead>
            <tbody>
              {s.shipping.map((t, i) => (
                <tr key={i}>
                  <td>{tierRange(s.shipping, i)}</td>
                  <td>
                    {t.upToKg === null ? <span className="muted">ขึ้นไป</span> : (
                      <input className="input input--sm" style={{ maxWidth: 120 }} type="number" min={0.1} step={0.1} value={t.upToKg} aria-label={`น้ำหนักสูงสุดช่วงที่ ${i + 1}`} onChange={(e) => setTier(i, 'upToKg', Number(e.target.value))} />
                    )}
                  </td>
                  <td>
                    <input className="input input--sm" style={{ maxWidth: 120 }} type="number" min={0} value={t.fee} aria-label={`ค่าส่งช่วงที่ ${i + 1}`} onChange={(e) => setTier(i, 'fee', Number(e.target.value))} />
                  </td>
                  <td>
                    {s.shipping.length > 1 && (
                      <button type="button" className="admin-tiers__remove" aria-label={`ลบช่วงที่ ${i + 1}`} onClick={() => removeTier(i)}>✕</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" className="btn btn--ghost btn--sm" style={{ marginTop: 10 }} disabled={s.shipping.length >= 10} onClick={addTier}>+ เพิ่มช่วงน้ำหนัก</button>
          <p className="small" style={{ marginTop: 6 }}>ช่วงใหม่จะต่อท้ายเป็น "ขึ้นไป" แล้วช่วงก่อนหน้าจะมีน้ำหนักสูงสุดให้แก้ · น้ำหนักต้องเรียงจากน้อยไปมาก</p>
        </section>

        <section className="admin-card">
          <h2>แม่เหล็ก</h2>
          <div className="admin-grid">
            <label className="field">ราคาแม่เหล็กต่อชิ้น (บาท)<span className="field__hint">ลูกค้าที่เลือกเพิ่มแม่เหล็ก จ่าย จำนวนของสินค้านั้น × ราคานี้ ตั้งจำนวนในหน้าแก้สินค้า</span><input className="input" type="number" min={0} value={s.magnetPrice} onChange={(e) => patch({ magnetPrice: Number(e.target.value) })} /></label>
          </div>
        </section>
      </div>

      <div className="admin-actions" data-dirty={dirty} style={{ maxWidth: 860 }}>
        <button type="button" className="btn btn--primary btn--square" onClick={save} disabled={pending}>{pending ? 'กำลังบันทึก…' : 'บันทึก'}</button>
        {dirty && !pending && !error && <span className="admin-actions__status">● มีการแก้ไขที่ยังไม่บันทึก</span>}
        {saved && !pending && <span className="admin-note admin-note--ok" style={{ padding: '8px 12px' }}>บันทึกแล้ว หน้าร้านอัปเดตแล้ว</span>}
        {error && <span role="alert" className="admin-note admin-note--warn" style={{ padding: '8px 12px' }}>{error}</span>}
      </div>
    </>
  );
}
