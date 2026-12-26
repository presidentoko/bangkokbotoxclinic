#!/usr/bin/env node
// IndexNow: 배포 뒤 바뀐 URL 만 검색엔진(Bing·Naver·Yandex 등 참여처)에 알린다.
//   npx next build && node scripts/cf-export.mjs && npx wrangler deploy && node scripts/indexnow.mjs
// 바뀜 판단: .cf-dist 의 HTML 해시를 data/indexnow-hashes.json 과 비교(없으면 전부 새 URL).
// 키 파일: public/af94150d0c3250671bab4733f62f06e2.txt (사이트 루트에 같은 이름으로 서빙돼야 한다).
// --dry 면 보내지 않고 개수만 보여준다. 보낸 뒤에만 해시 파일을 갱신한다.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const KEY = "af94150d0c3250671bab4733f62f06e2";
const HOST = "www.thailandgolfguide.com";
const ROOT = process.cwd();
const DIST = path.join(ROOT, ".cf-dist");
const STORE = path.join(ROOT, "data", "indexnow-hashes.json");
const dry = process.argv.includes("--dry");

if (!fs.existsSync(DIST)) { console.error("no .cf-dist — build and cf-export first"); process.exit(1); }
const smRes = await fetch(`https://${HOST}/sitemap.xml`);
if (!smRes.ok) { console.error("sitemap fetch failed", smRes.status); process.exit(1); }
const urls = [...(await smRes.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());

const old = fs.existsSync(STORE) ? JSON.parse(fs.readFileSync(STORE, "utf8")) : {};
const next = {};
const changed = [];
for (const u of urls) {
  const p = new URL(u).pathname.replace(/\/+$/, "");
  const file = [p === "" ? "index.html" : p.slice(1) + ".html", path.join(p.slice(1), "index.html")]
    .map((f) => path.join(DIST, f)).find((f) => fs.existsSync(f));
  if (!file) continue;
  const h = crypto.createHash("sha1").update(fs.readFileSync(file)).digest("hex");
  next[u] = h;
  if (old[u] !== h) changed.push(u);
}
console.log(`sitemap ${urls.length}, hashed ${Object.keys(next).length}, changed ${changed.length}`);
if (dry || changed.length === 0) process.exit(0);

for (let i = 0; i < changed.length; i += 9000) {
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: changed.slice(i, i + 9000) }),
  });
  console.log("IndexNow", res.status, await res.text());
  if (res.status !== 200 && res.status !== 202) process.exit(1);
}
fs.writeFileSync(STORE, JSON.stringify(next, null, 2) + "\n");
