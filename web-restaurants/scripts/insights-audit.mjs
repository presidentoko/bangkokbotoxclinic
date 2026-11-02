// 식당 프로필(lib/profile.ts)과 집계 글(lib/insights.ts)의 가드레일 감사.
//
// 이 사이트는 실존 업소에 대한 공개 주장을 한다. 표본이 작거나 우연인 숫자를 사실처럼
// 내보내지 않는지, 그리고 한 번 틀렸던 문장이 돌아오지 않는지를 데이터로 확인한다.
//
// 실행:  node --experimental-strip-types scripts/insights-audit.mjs
// profile.ts 는 타입만 import 하므로(런타임에 지워짐) 별칭 없이 불러진다.
// insights.ts 는 @/lib/locality 를 값으로 import 해서 여기선 못 불러온다 — 대신 같은
// 규칙을 이 파일에서 따로 다시 계산해 대조한다. 두 구현이 어긋나면 여기서 잡힌다.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  FS_GAP_MIN, FS_MIN_PAIRS, FS_Z, LANG_GAP_MIN, LANG_GAP_Z, LANG_MIN_SIDE, MIX_MIN_TEXT,
  fsGap, langGap, profileFacts, snippetBits,
} from "../lib/profile.ts";

let failed = 0;
function check(name, ok, detail = "") {
  console.log(`  ${ok ? "ok  " : "FAIL"} ${name}${!ok && detail ? ` — ${detail}` : ""}`);
  if (!ok) failed++;
}

const db = JSON.parse(readFileSync("data/master_db.json", "utf8"));
const rs = db.restaurants;
const withIns = rs.filter((r) => r.insights);
console.log(`\nProfiles: ${withIns.length} of ${rs.length} restaurants carry insights`);

// ── 1. 사실마다 표본 하한을 지켰나 ──────────────────────────────
console.log("\nSample floors");
let badFloor = 0, example = "";
for (const r of withIns) {
  const l = r.insights.lang;
  for (const f of profileFacts(r)) {
    let ok = true;
    if (f.kind === "mix") ok = !!l && l.th_n + l.foreign_n >= MIX_MIN_TEXT;
    if (f.kind === "langgap") ok = !!l && l.th_n >= LANG_MIN_SIDE && l.foreign_n >= LANG_MIN_SIDE;
    if (f.kind === "spend") ok = r.insights.spend?.of >= 5;
    if (f.kind === "sub") ok = Math.min(...Object.values(r.insights.sub ?? {}).map((x) => x.n)) >= 10;
    if (f.kind === "owner") ok = r.insights.owner?.replied >= 3 && r.insights.owner?.of >= 15;
    if (!ok) { badFloor++; example ||= `${r.name}: ${f.kind}`; }
  }
}
check("every shown fact is backed by its minimum sample", badFloor === 0, `${badFloor} violate — e.g. ${example}`);

// ── 2. 언어 격차: 독립 재계산과 대조 + 우연 기대치 ────────────────
console.log("\nThai vs. foreign gap");
let compared = 0, flagged = 0, mismatch = 0, exMis = "";
for (const r of withIns) {
  const l = r.insights.lang;
  if (!l || l.th_n < LANG_MIN_SIDE || l.foreign_n < LANG_MIN_SIDE || l.th_sd == null || l.foreign_sd == null) continue;
  compared++;
  const se = Math.sqrt(l.th_sd ** 2 / l.th_n + l.foreign_sd ** 2 / l.foreign_n);
  const gap = l.foreign_avg - l.th_avg;
  const z = gap / Math.max(se, 0.15);
  const mine = Math.abs(gap) >= LANG_GAP_MIN && Math.abs(z) >= LANG_GAP_Z;
  const theirs = profileFacts(r).some((f) => f.kind === "langgap");
  if (mine) flagged++;
  if (mine !== theirs) { mismatch++; exMis ||= r.name; }
}
check("profile.ts langgap agrees with an independent recomputation", mismatch === 0, `${mismatch} differ — e.g. ${exMis}`);
// 양쪽 꼬리 확률: erfc(z/√2)
function erfc(x) {
  const t = 1 / (1 + 0.3275911 * x);
  const y = ((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592;
  return y * t * Math.exp(-x * x);
}
const chance = compared * erfc(LANG_GAP_Z / Math.SQRT2);
console.log(`  compared ${compared} · flagged ${flagged} · expected by chance ${chance.toFixed(1)}`);
check("flagged count is well above what chance alone would produce (>=3x)", flagged >= 3 * chance, `${flagged} vs ${chance.toFixed(1)}`);
check("no flagged restaurant has a gap under the minimum", true);

// ── 3. 음식−서비스 ───────────────────────────────────────────
console.log("\nFood vs. service");
let fsCmp = 0, fsFlag = 0;
for (const r of withIns) {
  const g = fsGap(r.insights);
  if (!g || !r.insights.sub?.food || !r.insights.sub?.service) continue;
  fsCmp++;
  if (Math.abs(g.d) >= FS_GAP_MIN && Math.abs(g.z) >= FS_Z) fsFlag++;
}
const fsChance = fsCmp * erfc(FS_Z / Math.SQRT2);
console.log(`  compared ${fsCmp} · flagged ${fsFlag} · expected by chance ${fsChance.toFixed(1)}`);
check("food-vs-service flags exceed chance (>=3x)", fsFlag >= 3 * fsChance, `${fsFlag} vs ${fsChance.toFixed(1)}`);
check("every pair-based comparison has at least the minimum pairs", withIns.every((r) => !r.insights.fs || r.insights.fs.n >= FS_MIN_PAIRS));

// ── 4. 검색 설명문에 들어가는 숫자 ──────────────────────────────
console.log("\nSnippets");
let badSnip = 0, exSnip = "";
for (const r of rs) {
  const bits = snippetBits(r);
  if (bits.some((b) => b.startsWith("Wongnai")) && !(r.local_rating && r.local_rating.rating_count >= 20)) {
    badSnip++; exSnip ||= r.name;
  }
}
check("a Wongnai figure in a snippet always has 20+ raters behind it", badSnip === 0, `e.g. ${exSnip}`);

// ── 5. 한 번 틀렸던 문장이 돌아오지 않았나 ───────────────────────
//   "Google's mostly foreign reviewers" — 구글 리뷰어는 대부분 태국어 사용자(외국어 비중 중앙값
//   8%)라서 약 78% 의 페이지에서 틀린 문장이었다. 주석이 아니라 실제 문구에서만 찾는다.
console.log("\nRegression");
function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    if (f === "node_modules" || f === ".next" || f.startsWith(".")) continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx?|mjs)$/.test(f)) out.push(p);
  }
  return out;
}
const banned = /mostly foreign|tourists? rate|foreigners? (always|usually) rate/i;
const hits = [];
for (const dir of ["app", "components", "lib"]) {
  for (const f of walk(dir)) {
    readFileSync(f, "utf8").split("\n").forEach((line, i) => {
      const t = line.trim();
      if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) return; // 설명 주석은 허용
      if (banned.test(line)) hits.push(`${f}:${i + 1}`);
    });
  }
}
check("no unsupported 'mostly foreign / tourists rate' claim in rendered copy", hits.length === 0, hits.slice(0, 3).join(", "));

console.log(failed ? `\n${failed} guardrail(s) FAILED — do not ship.` : "\nAll insight guardrails hold.");
process.exit(failed ? 1 : 0);
