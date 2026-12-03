import * as React from "react";

/**
 * Turns the simple story format into safe React elements (no raw HTML is ever inserted).
 *
 *   ## Heading        ### Smaller heading
 *   - list item       > quote
 *   **bold**   *italic*   [link text](https://example.com)
 *   ![photo caption](https://photo-address)   (on its own line)
 */

const safeHref = (u: string) => (/^(https?:\/\/|\/|mailto:)/i.test(u) ? u : "#");

function inline(text: string, keyBase: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)\s]+\))/g;
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(re)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(text.slice(last, idx));
    const tok = m[0];
    const key = `${keyBase}-${i++}`;
    if (tok.startsWith("**")) out.push(<strong key={key}>{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith("*")) out.push(<em key={key}>{tok.slice(1, -1)}</em>);
    else {
      const mm = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(tok);
      const href = safeHref(mm?.[2] ?? "#");
      out.push(
        <a
          key={key}
          href={href}
          className="font-medium text-[var(--primary)] underline underline-offset-2"
          {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {mm?.[1]}
        </a>,
      );
    }
    last = idx + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function StoryBody({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let para: string[] = [];
  let list: string[] = [];
  let k = 0;

  const flushPara = () => {
    if (!para.length) return;
    const joined = para.join(" ");
    blocks.push(
      <p key={`p${k++}`} className="text-[17px] leading-8 text-[var(--fg)]">
        {inline(joined, `p${k}`)}
      </p>,
    );
    para = [];
  };
  const flushList = () => {
    if (!list.length) return;
    blocks.push(
      <ul key={`l${k++}`} className="list-disc space-y-1.5 pl-6 text-[17px] leading-8 text-[var(--fg)]">
        {list.map((li, i) => (
          <li key={i}>{inline(li, `l${k}-${i}`)}</li>
        ))}
      </ul>,
    );
    list = [];
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushPara();
      flushList();
      continue;
    }
    const img = /^!\[([^\]]*)\]\((https:\/\/[^)\s]+)\)$/.exec(line);
    if (img) {
      flushPara();
      flushList();
      blocks.push(
        <figure key={`f${k++}`} className="my-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img[2]} alt={img[1] ?? ""} loading="lazy" className="w-full rounded-2xl border border-[var(--border)]" />
          {img[1] && <figcaption className="mt-2 text-center text-sm text-[var(--fg-muted)]">{img[1]}</figcaption>}
        </figure>,
      );
    } else if (line.startsWith("### ")) {
      flushPara();
      flushList();
      blocks.push(
        <h3 key={`h${k++}`} className="pt-2 text-xl font-semibold text-[var(--fg)]">
          {line.slice(4)}
        </h3>,
      );
    } else if (line.startsWith("## ")) {
      flushPara();
      flushList();
      blocks.push(
        <h2 key={`h${k++}`} className="pt-4 text-2xl font-bold text-[var(--fg)]">
          {line.slice(3)}
        </h2>,
      );
    } else if (line.startsWith("- ")) {
      flushPara();
      list.push(line.slice(2));
    } else if (line.startsWith("> ")) {
      flushPara();
      flushList();
      blocks.push(
        <blockquote
          key={`q${k++}`}
          className="border-l-4 border-[var(--primary)] bg-[var(--bg-muted)] px-4 py-3 text-lg italic text-[var(--fg)]"
        >
          {inline(line.slice(2), `q${k}`)}
        </blockquote>,
      );
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();

  return <div className="space-y-5">{blocks}</div>;
}
