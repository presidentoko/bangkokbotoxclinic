// 사이트맵 <lastmod> 를 "그 페이지 내용이 실제로 바뀐 날" 로 고친다 (postbuild).
//
// 왜 (2026-12-01 GSC 진단): app/sitemap.ts 는 거의 모든 URL 에 master_db 생성일을 찍는다.
// 그래서 배포할 때마다 3,747개 중 3,639개가 같은 날짜가 됐고, 구글은 이런 lastmod 를
// 믿지 않게 된다 — 정말 바뀐 페이지를 알릴 방법이 사라진다.
//
// 방법: out/ 의 각 페이지에서 보이는 글자만 뽑아 해시한다 (스크립트·스타일·태그 제외 —
// 빌드마다 바뀌는 JS 청크 이름이 섞이면 매번 "바뀜" 이 된다). data/sitemap_lastmod.json
// 에 URL → {해시, 날짜} 를 두고, 해시가 같으면 예전 날짜를 유지, 다르면 오늘 날짜.
// 처음 보는 URL 은 sitemap.ts 가 준 날짜를 그대로 쓴다 (블로그·가이드는 이미 실제 날짜).
//
// 바뀐 URL 목록은 data/sitemap_changed.txt 에 남긴다 — IndexNow 에 이것만 보내면 된다.

import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const WEB = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const OUT = join(WEB, "out");
const STORE = join(WEB, "data", "sitemap_lastmod.json");
const CHANGED = join(WEB, "data", "sitemap_changed.txt");
const SITE = "https://thaisupplyhub.com";
const today = new Date().toISOString().slice(0, 10);

const smPath = join(OUT, "sitemap.xml");
if (!existsSync(smPath)) {
  console.log("[sitemap-lastmod] out/sitemap.xml 없음 — 건너뜀");
  process.exit(0);
}
const store = existsSync(STORE) ? JSON.parse(readFileSync(STORE, "utf8")) : {};

function fileFor(loc) {
  const p = loc.replace(SITE, "") || "/";
  if (p === "/") return join(OUT, "index.html");
  const a = join(OUT, `${p}.html`);
  if (existsSync(a)) return a;
  const b = join(OUT, p, "index.html");
  return existsSync(b) ? b : null;
}

function textOf(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

let kept = 0, changed = 0, fresh = 0, missing = 0;
const changedUrls = [];
const xml = readFileSync(smPath, "utf8").replace(
  /<url>\s*<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g,
  (whole, loc, lastmod) => {
    const f = fileFor(loc);
    if (!f) { missing++; return whole; }
    const hash = createHash("sha1").update(textOf(readFileSync(f, "utf8"))).digest("hex").slice(0, 16);
    const prev = store[loc];
    let date;
    if (!prev) { date = lastmod.slice(0, 10); fresh++; }
    else if (prev.h === hash) { date = prev.d; kept++; }
    else { date = today; changed++; changedUrls.push(loc); }
    store[loc] = { h: hash, d: date };
    return whole.replace(`<lastmod>${lastmod}</lastmod>`, `<lastmod>${date}</lastmod>`);
  },
);

writeFileSync(smPath, xml);
writeFileSync(STORE, JSON.stringify(store));
writeFileSync(CHANGED, changedUrls.join("\n") + (changedUrls.length ? "\n" : ""));
console.log(`[sitemap-lastmod] 유지 ${kept} · 바뀜 ${changed} · 처음 ${fresh} · 파일 없음 ${missing}`);
