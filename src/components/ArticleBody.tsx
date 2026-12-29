import type { ReactNode } from 'react';
import { youTubeId } from '../lib/video';

/**
 * Renders an article body written in the admin with a small, safe subset of Markdown:
 *   ## Heading / ### Smaller heading
 *   - list item (or "1." for a numbered list)
 *   > quote
 *   ![caption](image URL)        on its own line
 *   a YouTube link               on its own line → embedded video
 *   **bold**, [text](link)       inside a paragraph
 * A blank line starts a new paragraph. Everything is rendered as React elements (no raw HTML),
 * and links/images only accept http(s), site paths and uploaded data: images.
 */

const safeHref = (u: string) => (/^(https?:\/\/|\/(?!\/)|mailto:|#)/i.test(u) ? u : null);
const safeImg = (u: string) => (/^(https?:\/\/|\/(?!\/)|data:image\/(png|jpe?g|gif|webp|avif);base64,)/i.test(u) ? u : null);

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] !== undefined) out.push(<strong key={`${key}-${i++}`}>{m[1]}</strong>);
    else {
      const href = safeHref(m[3]);
      const external = href && /^https?:/i.test(href);
      out.push(href ? <a key={`${key}-${i++}`} href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{m[2]}</a> : m[2]);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Joins the lines of a paragraph, keeping single line breaks. */
function lines(ls: string[], key: string): ReactNode[] {
  return ls.flatMap((l, i) => (i === 0 ? inline(l, `${key}-${i}`) : [<br key={`${key}-br${i}`} />, ...inline(l, `${key}-${i}`)]));
}

export function ArticleBody({ source, title }: { source: string; title?: string }) {
  const rows = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; start: number; items: string[] } | null = null;
  // Numbered items split by paragraphs keep counting (1. … text … 1. → 1, 2) until the next heading.
  let nextNumber = 1;
  let quote: string[] = [];
  let k = 0;

  const flush = () => {
    if (para.length) blocks.push(<p key={k++}>{lines(para, `p${k}`)}</p>);
    if (list) {
      const items = list.items.map((it, i) => <li key={i}>{inline(it, `l${k}-${i}`)}</li>);
      if (list.ordered) {
        blocks.push(<ol key={k++} start={list.start === 1 ? undefined : list.start}>{items}</ol>);
        nextNumber = list.start + list.items.length;
      } else blocks.push(<ul key={k++}>{items}</ul>);
    }
    if (quote.length) blocks.push(<blockquote key={k++}>{lines(quote, `q${k}`)}</blockquote>);
    para = [];
    list = null;
    quote = [];
  };

  for (const raw of rows) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const h = /^(#{2,3})\s+(.+)$/.exec(line);
    if (h) {
      flush();
      nextNumber = 1;
      blocks.push(h[1].length === 2 ? <h2 key={k++}>{inline(h[2], `h${k}`)}</h2> : <h3 key={k++}>{inline(h[2], `h${k}`)}</h3>);
      continue;
    }
    const image = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(line);
    if (image) {
      flush();
      const src = safeImg(image[2]);
      if (src) {
        blocks.push(
          <figure key={k++}>
            {/* Uploaded images can live anywhere (Blob storage or inline), so a plain img is used. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={image[1]} loading="lazy" />
            {image[1] && <figcaption>{image[1]}</figcaption>}
          </figure>,
        );
      }
      continue;
    }
    const yt = /^(https?:\/\/)?(www\.|m\.)?(youtube\.com|youtu\.be)\/\S+$/i.test(line) ? youTubeId(line) : null;
    if (yt) {
      flush();
      blocks.push(
        <div key={k++} className="article-video">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${yt}?rel=0&modestbranding=1`}
            title={title ? `${title} (YouTube)` : 'YouTube'}
            loading="lazy"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
          />
        </div>,
      );
      continue;
    }
    const li = /^([-*]|\d+[.)])\s+(.+)$/.exec(line);
    if (li) {
      const ordered = /\d/.test(li[1]);
      if (para.length || quote.length || (list && list.ordered !== ordered)) flush();
      if (!list) {
        // A list written as "1." continues the count; any other number is kept as written.
        const written: number = ordered ? parseInt(li[1], 10) : 1;
        list = { ordered, start: ordered && written === 1 ? nextNumber : written, items: [] };
      }
      list.items.push(li[2]);
      continue;
    }
    const q = /^>\s?(.*)$/.exec(line);
    if (q) {
      if (para.length || list) flush();
      quote.push(q[1]);
      continue;
    }
    if (list || quote.length) flush();
    para.push(line);
  }
  flush();
  return <div className="article-body">{blocks}</div>;
}
