'use client';

import { useState } from 'react';
import { Logo } from '../components/Logo';
import { baht } from '../data/format';
import '../components/SiteHeader.css';
import './PartnerPage.css';

export interface PartnerLink { title: string; sub: string; url: string; img?: string; group?: string }

interface Props {
  code: string;
  name: string;
  /** e.g. "5%"; '' when the code gives no discount (commission only). */
  discount: string;
  minSubtotal: number;
  commission: string;
  /** Discount + commission when both are flat percentages, e.g. "10%". */
  total: string;
  /** Why the code doesn't work right now (expired, used up, switched off), or null. */
  problem: string | null;
  pages: PartnerLink[];
  items: PartnerLink[];
}

/** Partner's private page: every product and category with their referral link, ready to copy into a post. */
export function PartnerPage({ code, name, discount, minSubtotal, commission, total, problem, pages, items }: Props) {
  const [copied, setCopied] = useState('');
  const copy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Older browsers: fall back to a temporary text box.
      const t = document.createElement('textarea');
      t.value = text;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    setCopied(id);
    setTimeout(() => setCopied((c) => (c === id ? '' : c)), 2000);
  };
  const offer = discount ? `กดลิงก์นี้ลด ${discount} อัตโนมัติ${minSubtotal > 0 ? ` (ยอดตั้งแต่ ${baht(minSubtotal)})` : ''}` : '';
  const postText = (l: PartnerLink) => [l.title, l.sub, offer, l.url].filter(Boolean).join('\n');
  const groups = [...new Set(items.map((i) => i.group ?? ''))];

  const Row = ({ l, id }: { l: PartnerLink; id: string }) => (
    <li className="pl-row">
      {l.img !== undefined && (
        <div className="pl-row__img">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {l.img && <img src={l.img} alt="" loading="lazy" />}
        </div>
      )}
      <div className="pl-row__main">
        <p className="pl-row__title">{l.title}</p>
        <p className="small">{l.sub}</p>
        <input className="input pl-row__url" readOnly value={l.url} aria-label={`ลิงก์ ${l.title}`} onFocus={(e) => e.target.select()} />
      </div>
      <div className="pl-row__actions">
        <button type="button" className="btn btn--primary btn--sm" onClick={() => copy(`${id}:link`, l.url)}>
          {copied === `${id}:link` ? 'คัดลอกแล้ว ✓' : 'คัดลอกลิงก์'}
        </button>
        <button type="button" className="btn btn--outline btn--sm" onClick={() => copy(`${id}:post`, postText(l))}>
          {copied === `${id}:post` ? 'คัดลอกแล้ว ✓' : 'คัดลอกข้อความโพสต์'}
        </button>
      </div>
    </li>
  );

  return (
    <main className="container pl-page">
      <Logo />
      <p className="eyebrow" style={{ marginTop: 28 }}>Partner links</p>
      <h1 className="pl-title">{name ? `สวัสดี ${name}` : `ลิงก์แนะนำของโค้ด ${code}`}</h1>
      <div className="pl-terms">
        <div><span>โค้ดของคุณ</span><strong>{code}</strong></div>
        {total && <div className="pl-terms__total"><span>รวม</span><strong>{total}</strong></div>}
        <div><span>ส่วนลดลูกค้า</span><strong>{discount || '0% (ราคาปกติ)'}</strong></div>
        {commission && <div><span>ค่าคอมมิชชั่นของคุณ</span><strong>{commission}</strong></div>}
      </div>
      {problem && <p className="admin-note admin-note--warn" style={{ marginTop: 16 }}>ตอนนี้โค้ดนี้ใช้ไม่ได้ (ปิดอยู่ หมดอายุ หรือครบจำนวนแล้ว) ติดต่อร้านก่อนโพสต์</p>}
      <div className="pl-how">
        <p><strong>วิธีใช้</strong> เลือกสินค้าหรือหมวดที่จะโพสต์ แล้วกด <em>คัดลอกลิงก์</em> หรือ <em>คัดลอกข้อความโพสต์</em> (ชื่อ ราคา {discount ? 'ส่วนลด ' : ''}และลิงก์) ไปวางใน Facebook, Instagram, LINE หรือ TikTok ได้เลย</p>
        <p>ลูกค้าที่กดลิงก์ ระบบจำไว้ 30 วัน{discount ? ` และใส่โค้ด ${code} ให้อัตโนมัติตอนชำระเงิน` : ''} ทุกออร์เดอร์นับเป็นของคุณ ถ้าลูกค้ากดลิงก์ของคนอื่นทีหลัง จะนับให้ลิงก์ล่าสุด</p>
        {discount && <p className="small">ส่วนลดของโค้ดไม่ใช้ซ้ำกับโปรคอมโบหรือโปรซื้อครบยอดของร้าน แต่ออร์เดอร์นั้นยังนับค่าคอมให้คุณ</p>}
      </div>

      <section className="pl-section" aria-labelledby="pl-pages">
        <h2 id="pl-pages">หมวดและหน้ารวม</h2>
        <ul className="pl-list">{pages.map((l, i) => <Row key={l.url} l={l} id={`p${i}`} />)}</ul>
      </section>

      {groups.map((g) => (
        <section key={g} className="pl-section" aria-label={g || 'สินค้า'}>
          <h2>{g || 'สินค้า'}</h2>
          <ul className="pl-list">
            {items.filter((i) => (i.group ?? '') === g).map((l) => <Row key={l.url} l={l} id={l.url} />)}
          </ul>
        </section>
      ))}
      <p className="small" style={{ marginTop: 40 }}>หน้านี้เป็นของคุณคนเดียว กรุณาอย่าแชร์ลิงก์หน้านี้ (แชร์ได้เฉพาะลิงก์สินค้าด้านบน) · ราคาอัปเดตตามหน้าร้าน</p>
    </main>
  );
}
