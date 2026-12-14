'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition, type ChangeEvent } from 'react';
import { ArticleBody } from '../../components/ArticleBody';
import { ACTIVITY_SECTIONS } from '../../data/activities';
import { isLiveArticle } from '../../lib/articleText';
import { slugify } from '../../lib/slug';
import type { Article } from '../../lib/types';
import { youTubeId } from '../../lib/video';
import { removeArticle, saveArticleAction, uploadArticleImage } from '../../server/actions/admin';
import '../ActivitiesPages.css';

/** Bangkok date + time for <input type="datetime-local"> and back. */
const toLocal = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 16);
const fromLocal = (v: string) => (v ? new Date(`${v}:00+07:00`).toISOString() : new Date().toISOString());

type Lang = 'th' | 'en';

export function ArticleEditor({ article }: { article: Article }) {
  const router = useRouter();
  const [a, setA] = useState(article);
  const [saved, setSaved] = useState(article);
  const [tab, setTab] = useState<Lang>('th');
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const patch = (p: Partial<Article>) => {
    setNotice('');
    setA((x) => ({ ...x, ...p }));
  };
  const dirty = JSON.stringify(a) !== JSON.stringify(saved);
  const bodyKey = tab === 'th' ? 'body' : 'bodyEn';
  const autoSlug = slugify(a.slug) || slugify(a.titleEn) || (a.id ? a.id.replace(/_/g, '-') : '(สร้างให้อัตโนมัติ)');

  const upload = async (file: File | undefined) => {
    if (!file) return null;
    setUploading(true);
    setError('');
    const f = new FormData();
    f.set('file', file);
    const res = await uploadArticleImage(f).catch(() => ({ error: 'อัปโหลดไม่สำเร็จ', url: undefined }));
    setUploading(false);
    if (res.error || !res.url) {
      setError(res.error ?? 'อัปโหลดไม่สำเร็จ');
      return null;
    }
    return res.url;
  };

  /** Inserts text into the body at the cursor; `wrap` surrounds the selection instead. */
  const insert = (before: string, after = '', placeholder = '', block = false) => {
    const el = bodyRef.current;
    const text = a[bodyKey];
    const s = el?.selectionStart ?? text.length;
    const e = el?.selectionEnd ?? text.length;
    const sel = text.slice(s, e) || placeholder;
    // Block items (headings, images, videos) go on their own line.
    const pre = block && s > 0 && text[s - 1] !== '\n' ? '\n\n' : '';
    const post = block && text[e] !== undefined && text[e] !== '\n' ? '\n\n' : block ? '\n' : '';
    const next = text.slice(0, s) + pre + before + sel + after + post + text.slice(e);
    patch({ [bodyKey]: next } as Partial<Article>);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const start = s + pre.length + before.length;
      el.setSelectionRange(start, start + sel.length);
    });
  };

  const insertImage = async (ev: ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    const url = await upload(file);
    if (url) insert('![', `](${url})`, tab === 'th' ? 'คำบรรยายรูป' : 'Photo caption', true);
  };

  const insertLink = () => {
    const url = prompt('ลิงก์ (เช่น https://... หรือ /products/place-board)');
    if (url) insert('[', `](${url.trim()})`, 'ข้อความลิงก์');
  };

  const insertVideo = () => {
    const url = prompt('ลิงก์ YouTube');
    if (!url) return;
    if (!youTubeId(url)) return setError('ลิงก์ YouTube ไม่ถูกต้อง');
    insert(url.trim(), '', '', true);
  };

  const save = (next: Article = a) =>
    start(async () => {
      setError('');
      setNotice('');
      const res = await saveArticleAction(next).catch((e: Error) => ({ error: e.message, id: undefined, slug: undefined }));
      if (res.error || !res.id) return setError(res.error ?? 'บันทึกไม่สำเร็จ');
      const done = { ...next, id: res.id, slug: res.slug ?? next.slug };
      setA(done);
      setSaved(done);
      setNotice('บันทึกแล้ว');
      if (!article.id) router.replace(`/admin/activities/${res.id}`);
      else router.refresh();
    });

  const live = saved.id && isLiveArticle(saved);

  return (
    <>
      <p className="small"><Link href="/admin/activities">← บทความทั้งหมด</Link></p>
      <div className="admin-head" style={{ marginTop: 6 }}>
        <h1>{article.id ? 'แก้ไขบทความ' : 'เขียนบทความ'}</h1>
        {live && <a href={`/activities/${saved.section}/${saved.slug}`} target="_blank" rel="noopener" className="btn btn--outline btn--square">ดูหน้าเว็บ ↗</a>}
      </div>

      <section className="admin-card" style={{ marginTop: 18 }}>
        <h2>ข้อมูลหลัก</h2>
        <div className="admin-grid">
          <label className="field" style={{ gridColumn: '1 / -1' }}>หมวด
            <select className="input" value={a.section} onChange={(e) => patch({ section: e.target.value as Article['section'] })}>
              {ACTIVITY_SECTIONS.map((s) => <option key={s.id} value={s.id}>{s.label} · {s.th}</option>)}
            </select>
          </label>
          <label className="field">หัวข้อ (ภาษาไทย)
            <input className="input" value={a.title} onChange={(e) => patch({ title: e.target.value })} />
          </label>
          <label className="field">หัวข้อ (English)
            <span className="field__hint">ว่างไว้ = ใช้ภาษาไทย</span>
            <input className="input" lang="en" value={a.titleEn} onChange={(e) => patch({ titleEn: e.target.value })} />
          </label>
          <label className="field">คำโปรย (ภาษาไทย)
            <span className="field__hint">1-2 บรรทัด แสดงในการ์ดบทความและตอนแชร์ลิงก์</span>
            <textarea className="input" rows={3} value={a.excerpt} onChange={(e) => patch({ excerpt: e.target.value })} />
          </label>
          <label className="field">คำโปรย (English)
            <span className="field__hint">ว่างไว้ = ใช้ภาษาไทย</span>
            <textarea className="input" rows={3} lang="en" value={a.excerptEn} onChange={(e) => patch({ excerptEn: e.target.value })} />
          </label>
          <label className="field" style={{ gridColumn: '1 / -1' }}>ลิงก์ของบทความ (slug)
            <span className="field__hint">ภาษาอังกฤษตัวเล็ก ตัวเลข และขีด · ว่างไว้ = สร้างจากหัวข้อภาษาอังกฤษ · ลิงก์: build-a-bond.com/activities/{a.section}/{autoSlug}</span>
            <input className="input" lang="en" value={a.slug} placeholder={autoSlug} onChange={(e) => patch({ slug: e.target.value })} onBlur={() => a.slug && patch({ slug: slugify(a.slug) })} />
          </label>
        </div>
      </section>

      <section className="admin-card" style={{ marginTop: 18 }}>
        <h2>รูปปก</h2>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ width: 240, aspectRatio: '16 / 10', borderRadius: 12, overflow: 'hidden', background: 'var(--sand-2)', border: '1px solid var(--line)' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {a.cover && <img src={a.cover} alt="รูปปก" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label className="btn btn--outline btn--sm" style={{ cursor: 'pointer' }}>
              {uploading ? 'กำลังอัปโหลด…' : a.cover ? 'เปลี่ยนรูปปก' : 'อัปโหลดรูปปก'}
              <input type="file" accept="image/*" hidden disabled={uploading} onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; const url = await upload(f); if (url) patch({ cover: url }); }} />
            </label>
            {a.cover && <button type="button" className="text-btn text-btn--link" onClick={() => patch({ cover: '' })}>เอารูปปกออก</button>}
            <span className="small">แนวนอน 16:10 ไม่เกิน 4 MB</span>
          </div>
        </div>
      </section>

      <section className="admin-card" style={{ marginTop: 18 }}>
        <h2>เนื้อหา</h2>
        <div className="admin__tabs" role="tablist" style={{ marginTop: 0 }}>
          <button type="button" role="tab" aria-selected={tab === 'th'} onClick={() => setTab('th')}>ภาษาไทย</button>
          <button type="button" role="tab" aria-selected={tab === 'en'} onClick={() => setTab('en')}>English <span>{a.bodyEn.trim() ? 'มี' : 'ใช้ภาษาไทย'}</span></button>
        </div>
        <div className="admin-editor__bar" role="toolbar" aria-label="จัดรูปแบบ">
          <button type="button" onClick={() => insert('## ', '', tab === 'th' ? 'หัวข้อ' : 'Heading', true)}>หัวข้อ</button>
          <button type="button" onClick={() => insert('### ', '', tab === 'th' ? 'หัวข้อย่อย' : 'Subheading', true)}>หัวข้อย่อย</button>
          <button type="button" onClick={() => insert('**', '**', 'ตัวหนา')}><strong>B</strong> ตัวหนา</button>
          <button type="button" onClick={() => insert('- ', '', 'รายการ', true)}>• รายการ</button>
          <button type="button" onClick={() => insert('> ', '', 'ข้อความเน้น', true)}>❝ กล่องเน้น</button>
          <button type="button" onClick={insertLink}>ลิงก์</button>
          <label className="admin-editor__file">
            {uploading ? 'กำลังอัปโหลด…' : 'ใส่รูป'}
            <input type="file" accept="image/*" hidden disabled={uploading} onChange={insertImage} />
          </label>
          <button type="button" onClick={insertVideo}>วิดีโอ YouTube</button>
          <button type="button" className="admin-editor__preview" aria-pressed={preview} onClick={() => setPreview((p) => !p)}>{preview ? 'กลับไปแก้ไข' : 'ดูตัวอย่าง'}</button>
        </div>
        {preview ? (
          <div className="admin-editor__preview-box">
            {(tab === 'en' ? a.bodyEn.trim() || a.body : a.body).trim() ? (
              <ArticleBody source={tab === 'en' ? a.bodyEn.trim() || a.body : a.body} />
            ) : (
              <p className="muted">ยังไม่มีเนื้อหา</p>
            )}
          </div>
        ) : (
          <textarea
            ref={bodyRef}
            className="input admin-editor__text"
            lang={tab}
            aria-label={tab === 'th' ? 'เนื้อหาภาษาไทย' : 'เนื้อหาภาษาอังกฤษ'}
            placeholder={tab === 'en' ? 'ว่างไว้ = ใช้เนื้อหาภาษาไทย' : 'เขียนเนื้อหาที่นี่ เว้นบรรทัดว่างเพื่อขึ้นย่อหน้าใหม่'}
            value={a[bodyKey]}
            onChange={(e) => patch({ [bodyKey]: e.target.value } as Partial<Article>)}
          />
        )}
        <p className="small" style={{ marginTop: 8 }}>
          เว้นบรรทัดว่าง = ย่อหน้าใหม่ · <code>## หัวข้อ</code> · <code>- รายการ</code> · <code>**ตัวหนา**</code> · <code>[ข้อความ](ลิงก์)</code> ·
          รูป <code>![คำบรรยาย](ลิงก์รูป)</code> และลิงก์ YouTube ต้องอยู่บรรทัดของตัวเอง
        </p>
      </section>

      <section className="admin-card" style={{ marginTop: 18 }}>
        <h2>เผยแพร่</h2>
        <div className="admin-grid">
          <label className="field">วันที่เผยแพร่
            <span className="field__hint">เวลาไทย · ตั้งเป็นวันข้างหน้า = ตั้งเวลาเผยแพร่ (ขึ้นเว็บภายใน 1 ชม. หลังถึงเวลา)</span>
            <input className="input" type="datetime-local" value={toLocal(a.publishedAt)} onChange={(e) => patch({ publishedAt: fromLocal(e.target.value) })} />
          </label>
        </div>
        <label className="admin-check" style={{ marginTop: 8 }}>
          <input type="checkbox" checked={a.published} onChange={(e) => patch({ published: e.target.checked })} />
          เผยแพร่บนหน้าเว็บ (ไม่ติ๊ก = เก็บเป็นฉบับร่าง)
        </label>
      </section>

      <div className="admin-actions" data-dirty={dirty}>
        <button type="button" className="btn btn--primary btn--square" disabled={pending || uploading} onClick={() => save()}>
          {pending ? 'กำลังบันทึก…' : 'บันทึก'}
        </button>
        {!a.published && (
          <button type="button" className="btn btn--outline btn--square" disabled={pending || uploading} onClick={() => save({ ...a, published: true })}>
            บันทึกและเผยแพร่
          </button>
        )}
        {dirty && !pending && <span className="admin-actions__status">ยังไม่ได้บันทึก</span>}
        {notice && !dirty && <span className="admin-note admin-note--ok" style={{ padding: '6px 12px' }}>{notice}</span>}
        {error && <span role="alert" className="admin-note admin-note--warn" style={{ padding: '6px 12px' }}>{error}</span>}
        {article.id && (
          <button type="button" className="btn btn--square btn--danger" style={{ marginLeft: 'auto', fontSize: 14 }} disabled={pending}
            onClick={() => { if (confirm(`ลบบทความ "${saved.title}"? ลบแล้วกู้คืนไม่ได้`)) start(async () => { await removeArticle(article.id); router.replace('/admin/activities'); }); }}>
            ลบบทความ
          </button>
        )}
      </div>
    </>
  );
}
