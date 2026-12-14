import Link from 'next/link';
import { ACTIVITY_SECTIONS, sectionInfo } from '../../data/activities';
import type { Article } from '../../lib/types';
import { isLiveArticle } from '../../lib/articleText';

const showDate = (iso: string) => new Date(iso).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' });

function status(a: Article) {
  if (!a.published) return { label: 'ฉบับร่าง', tone: 'tag--sand' };
  if (!isLiveArticle(a)) return { label: 'ตั้งเวลาไว้', tone: 'tag--sky' };
  return { label: 'เผยแพร่แล้ว', tone: 'tag--green' };
}

export function ArticlesAdmin({ articles }: { articles: Article[] }) {
  return (
    <>
      <div className="admin-head">
        <h1>กิจกรรม / บทความ</h1>
        <Link href="/admin/activities/new" className="btn btn--primary btn--square">+ เขียนบทความ</Link>
      </div>
      <p className="small" style={{ marginTop: 6 }}>
        บทความในเมนู Activities with your dogs บนหน้าเว็บ แบ่ง 3 หมวด: {ACTIVITY_SECTIONS.map((s) => `${s.label} (${s.th})`).join(' · ')} ·
        บันทึกแบบฉบับร่างไว้ก่อนได้ ลูกค้าเห็นเฉพาะบทความที่กดเผยแพร่และถึงเวลาเผยแพร่แล้ว
      </p>
      <div className="admin__table-wrap" style={{ marginTop: 18 }}>
        <table className="admin__table">
          <thead><tr><th /><th>บทความ</th><th>หมวด</th><th>วันที่เผยแพร่</th><th>สถานะ</th><th /></tr></thead>
          <tbody>
            {articles.length === 0 && (
              <tr><td colSpan={6} style={{ padding: 28, textAlign: 'center' }} className="muted">ยังไม่มีบทความ กด "+ เขียนบทความ" เพื่อเริ่ม</td></tr>
            )}
            {articles.map((a) => {
              const st = status(a);
              return (
                <tr key={a.id}>
                  <td style={{ width: 72 }}>
                    <div className="admin-thumb">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {a.cover && <img src={a.cover} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                    </div>
                  </td>
                  <td>
                    <Link href={`/admin/activities/${a.id}`} className="strong">{a.title}</Link>
                    {a.titleEn && <><br /><span className="small" lang="en">{a.titleEn}</span></>}
                  </td>
                  <td className="small">{sectionInfo(a.section)?.label ?? a.section}</td>
                  <td className="small">{showDate(a.publishedAt)}</td>
                  <td><span className={`tag ${st.tone}`}>{st.label}</span></td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {isLiveArticle(a) && <a href={`/activities/${a.section}/${a.slug}`} target="_blank" rel="noopener" className="small" style={{ marginRight: 14 }}>ดูหน้าเว็บ ↗</a>}
                    <Link href={`/admin/activities/${a.id}`} className="text-btn text-btn--link">แก้ไข</Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
