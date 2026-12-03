/**
 * velog 보관본 → 블로그 글 원본으로 옮긴다 (일회성 · 멱등).
 * 사용: node tools/migrate-velog.mjs [--offline]
 *
 * 입력: docs/archive/velog/*.md (tools/import-velog.mjs 결과, 원문 그대로)
 * 출력: apps/web/content/posts/<slug>.md · apps/web/public/blog/img/<hash>.<ext>
 *
 * - 본문이 사실상 비어 있는 글(공백 제외 20자 미만 — 빈 글 · 테스트 입력)은 옮기지 않고 목록만 출력한다.
 * - category: Experience 시리즈 → 회고, 나머지(TIL · Trouble Shooting · Coding Test · 시리즈 없음) → 개발 (docs/architecture.md §1.6)
 * - 이미지: 코드 블록 밖의 `![](http…)` · `<img src="http…">` 와 썸네일을 내려받아 같은 출처로 바꾼다
 *   (velog CDN 핫링크에 기대지 않고, CSP img-src 'self' 를 유지하려고). 파일 이름은 URL 해시라 다시 돌려도 같다.
 *   이미 받은 파일은 건너뛴다. 받지 못한 이미지(원본 링크 만료 등)는 외부 URL 대신 안내 문구로 바꾸고 목록으로 보고한다.
 * - velog 요약(description)은 마크다운 조각이 섞여 있어 옮기지 않는다 — 요약은 앱이 본문에서 만든다.
 * - --offline: 내려받지 않고 이미 받은 파일만 연결한다(테스트 · 재생성용).
 * - 다시 돌리면 content/posts 를 통째로 다시 쓴다 → 옮긴 뒤 글을 손으로 고쳤다면 이 스크립트를 다시 돌리지 않는다(고친 내용이 사라진다).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'docs/archive/velog');
const OUT = join(ROOT, 'apps/web/content/posts');
const IMG_DIR = join(ROOT, 'apps/web/public/blog/img');
const IMG_URL = '/blog/img';
const offline = process.argv.includes('--offline');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EXT_BY_TYPE = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg' };

/** 슬러그: 한글 유지, 점 · 공백 · URL 예약 문자는 - 로 */
export const slugify = (s) =>
  s
    .normalize('NFC')
    .replace(/[.\s/\\?#%&=+:;,'"<>|*()[\]{}!@$^`~]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
    .replace(/-$/, '');

const SERIES = [
  [/today i learn|til/i, 'TIL'],
  [/trouble/i, 'Trouble Shooting'],
  [/coding test/i, 'Coding Test'],
  [/experience/i, 'Experience'],
];
const seriesName = (s) => (s ? (SERIES.find(([re]) => re.test(s))?.[1] ?? s.replace(/^\P{L}+/u, '').trim()) : null);
const categoryOf = (series) => (series === 'Experience' ? '회고' : '개발');

const hashName = (url) => createHash('sha1').update(url).digest('hex').slice(0, 16);
const extFromUrl = (url) => {
  const m = /\.(png|jpe?g|gif|webp|svg)(?:$|\?)/i.exec(new URL(url).pathname);
  return m ? m[1].toLowerCase().replace('jpeg', 'jpg') : null;
};

const failed = [];
async function localize(url) {
  const base = hashName(url);
  const existing = existsSync(IMG_DIR) && readdirSync(IMG_DIR).find((f) => f.startsWith(`${base}.`));
  if (existing) return `${IMG_URL}/${existing}`;
  if (offline) {
    failed.push(url);
    return null;
  }
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'buddle-blog-migrate' } });
      if (!res.ok) throw new Error(`${res.status}`);
      const type = (res.headers.get('content-type') ?? '').split(';')[0].trim();
      const ext = EXT_BY_TYPE[type] ?? extFromUrl(url);
      if (!ext) throw new Error(`not an image: ${type}`);
      const file = `${base}.${ext}`;
      writeFileSync(join(IMG_DIR, file), Buffer.from(await res.arrayBuffer()));
      return `${IMG_URL}/${file}`;
    } catch (e) {
      if (attempt === 3) {
        failed.push(`${url} (${e.message})`);
        return null;
      }
      await sleep(600 * attempt);
    }
  }
}

const MISSING = '*(원본 이미지 링크가 만료되어 표시할 수 없어요.)*';
const isRemote = (u) => /^https?:\/\//i.test(u);
const MD_IMG = /(!\[[^\]]*\]\()(\S+?)((?:\s+"[^"]*")?\))/g;
const HTML_IMG = /(<img\b[^>]*?\bsrc=["'])([^"']+)(["'])/gi;

/** 코드 펜스 밖에서만 이미지 URL 을 바꾼다 */
async function rewriteImages(body) {
  const parts = body.split(/(^ {0,3}(?:```|~~~)[^\n]*\n[\s\S]*?^ {0,3}(?:```|~~~)[ \t]*$)/m);
  const out = [];
  for (const [i, part] of parts.entries()) {
    if (i % 2 === 1) {
      out.push(part);
      continue;
    }
    let text = part;
    for (const re of [MD_IMG, HTML_IMG]) {
      const urls = [...text.matchAll(re)].map((m) => m[2]).filter(isRemote);
      const map = new Map();
      for (const u of urls) if (!map.has(u)) map.set(u, await localize(u));
      text = text.replace(re, (all, a, u, b) => {
        if (!isRemote(u)) return all;
        const local = map.get(u);
        if (local) return `${a}${local}${b}`;
        return re === HTML_IMG ? all.replace(u, '') : MISSING;
      });
    }
    out.push(text);
  }
  return out.join('');
}

const meaningful = (body) => body.replace(/\s+/g, '').length >= 20;

async function main() {
  mkdirSync(IMG_DIR, { recursive: true });
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });

  const files = readdirSync(SRC).filter((f) => f.endsWith('.md')).sort();
  const skipped = [];
  const slugs = new Set();
  let written = 0;
  for (const file of files) {
    const { data, content } = matter(readFileSync(join(SRC, file), 'utf8'));
    if (!meaningful(content)) {
      skipped.push(`${file} (${content.trim().length}자)`);
      continue;
    }
    // velog 가 붙인 숫자뿐인 슬러그(예: "16")는 뜻이 없다 → 제목에서 만든다
    let slug = slugify(/^\d+$/.test(data.slug) ? data.title.replace(/^\P{L}+/u, '') : data.slug);
    if (slugs.has(slug)) slug = `${slug}-${String(data.velog_id).slice(0, 8)}`;
    slugs.add(slug);

    const series = seriesName(data.series);
    const body = (await rewriteImages(content.replace(/\r\n/g, '\n'))).trim();
    const thumbnail = data.thumbnail && isRemote(data.thumbnail) ? await localize(data.thumbnail) : null;
    const front = {
      title: data.title,
      slug,
      date: data.date,
      updated: data.updated ?? data.date,
      category: categoryOf(series),
      series,
      tags: data.tags ?? [],
      thumbnail,
      source: 'velog',
      source_url: data.source,
      source_id: data.velog_id,
    };
    const yaml = Object.entries(front)
      .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
      .join('\n');
    writeFileSync(join(OUT, `${slug}.md`), `---\n${yaml}\n---\n\n${body}\n`);
    written++;
  }

  console.log(`옮김 ${written}편 · 제외 ${skipped.length}편`);
  for (const s of skipped) console.log(`  제외: ${s}`);
  if (failed.length) {
    console.error(`이미지 ${failed.length}개를 받지 못했다:`);
    for (const f of failed) console.error(`  ${f}`);
  }
}

await main();
