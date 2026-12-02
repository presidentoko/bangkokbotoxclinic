// scripts/build-data.mjs
// Reads C:\dbd-scraper\hair\thaihairguide_master.csv → public/data/clinics.json
// Runs at pre-build time. All filtering / sort happens client-side at runtime.
import fs from "node:fs";
import path from "node:path";

const LOCAL_CSV = path.join(process.cwd(), "data", "master.csv");
// New location: the dbd-scraper folder is now bundled in the deliverable tree.
const DELIVERABLE_CSV = path.join(process.cwd(), "..", "dbd-scraper", "hair", "thaihairguide_master.csv");
const SOURCE_CSV =
  process.env.HAIR_MASTER_CSV ||
  (fs.existsSync(LOCAL_CSV) ? LOCAL_CSV
    : fs.existsSync(DELIVERABLE_CSV) ? DELIVERABLE_CSV
    : "C:\\dbd-scraper\\hair\\thaihairguide_master.csv");
const OUT_DIR = path.join(process.cwd(), "public", "data");
const OUT_FILE = path.join(OUT_DIR, "clinics.json");

if (!fs.existsSync(SOURCE_CSV)) {
  console.warn(`[build-data] master CSV not found: ${SOURCE_CSV}`);
  if (fs.existsSync(OUT_FILE)) {
    console.warn(`[build-data] keeping existing ${OUT_FILE} (no regen).`);
    process.exit(0);
  }
  console.error("[build-data] no existing clinics.json either — writing empty stub.");
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify({ generated_at: new Date().toISOString(), clinics: [] }, null, 2));
  process.exit(0);
}

// Opt-out blocklist — clinics that requested removal
const OPT_OUT_FILE = path.join(process.cwd(), "..", "data", "opt_out.json");
const optOutSet = new Set();
if (fs.existsSync(OPT_OUT_FILE)) {
  try {
    const { blocked } = JSON.parse(fs.readFileSync(OPT_OUT_FILE, "utf-8"));
    for (const { id, slug } of blocked) {
      if (id) optOutSet.add(id.toLowerCase());
      if (slug) optOutSet.add(slug.toLowerCase());
    }
    console.log(`[build-data] opt-out list: ${optOutSet.size} entries`);
  } catch (err) {
    console.warn(`[build-data] failed to parse ${OPT_OUT_FILE}, ignoring opt-out list:`, err.message);
  }
}

const { parse } = await import("csv-parse/sync");
const raw = fs.readFileSync(SOURCE_CSV, "utf-8").replace(/^﻿/, "");
const rows = parse(raw, { columns: true, skip_empty_lines: true });
console.log(`[build-data] loaded ${rows.length} rows`);

function safeJson(v, fallback) {
  if (typeof v !== "string" || !v.trim().startsWith("[")) return fallback;
  try { return JSON.parse(v); } catch { return fallback; }
}

function num(v, fallback = 0) {
  const n = parseFloat(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : fallback;
}

function slugify(s) {
  // ASCII-only — 태국어/한글을 slug에 보존하면 URL에서 percent-encoded로 깨져 보이고
  // 공유/백링크에 불리함. place_id suffix(6자)가 이미 유일성을 보장하므로
  // 비ASCII 문자는 그냥 제거해도 충돌 위험 없음.
  return String(s || "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

// Trust Score (0-100) — 2026-11-17 재설계. 옛 공식은 사진·영상·웹사이트·Bookimed(전부 0)와
// procedures(전원 "FUE,DHI")·is_hair_relevant(전원 True)에 점수를 줘서 모두가 같은 30점을
// 공짜로 받고, 남는 차이는 평점(15)·리뷰 수(15)뿐이라 상위권이 58–60에 뭉쳤다(방콕 1–4위
// 동점 60). 이제 실제로 있는 데이터 두 개만 쓴다:
//   ① 베이지안 보정 평점(70점): (n×평점 + m×C)/(n+m). m=50건, C=4.5★ — "4.5★ 리뷰 50건을
//      더 받은 것처럼" 계산해서 12건짜리 5.0이 900건짜리 4.9를 못 이긴다.
//      보정 평점 4.0★ 이하 = 0점, 5.0★ = 70점, 그 사이는 직선.
//   ② 리뷰 수(30점): log10(n+1)/log10(1001) — 1,000건이면 만점.
// 숫자는 data/trust_formula.json 한 곳에 있고, 사이트 설명문(lib/trustFormula.ts)도 같은 파일을 읽는다.
const TF = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "trust_formula.json"), "utf-8"));
function adjustedRating(c) {
  const r = num(c.rating);
  const n = num(c.review_count);
  if (!(r > 0)) return 0;
  return (n * r + TF.prior_reviews * TF.prior_rating) / (n + TF.prior_reviews);
}
function trustScore(c) {
  const adj = adjustedRating(c);
  const n = num(c.review_count);
  const ratingPart = TF.rating_points * Math.min(Math.max((adj - TF.rating_floor) / (5 - TF.rating_floor), 0), 1);
  const volumePart = TF.volume_points * Math.min(Math.log10(n + 1) / Math.log10(TF.volume_full_at + 1), 1);
  return Math.round(ratingPart + volumePart);
}

// ── Hair-transplant scope (2026-11-17) ──────────────────────────────────────
// 구글 카테고리만 믿으면 두피 살롱(Bee Choo)·SMP 스튜디오·안과+피부과·지방이식 클리닉이
// 모발이식 클리닉으로 섞였다. 규칙: ① data/hair_scope.json "exclude" 에 손으로 적은 곳은 제외
// (사유 포함) ② 구글 카테고리가 모발이식 카테고리가 아니면서 이름·리뷰 어디에도 이식 언급이
// 없으면 제외. 카테고리가 "Hair transplantation clinic" 이면 클리닉 스스로 고른 업종이라 유지.
const SCOPE = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "hair_scope.json"), "utf-8"));
const TRANSPLANT_CATEGORIES = new Set(["hair transplantation clinic"]);
// "fat grafting"(얼굴 지방이식)·"without hair transplant" 는 증거가 아니다.
const TRANSPLANT_EVIDENCE = /hair[\s-]*transplant|transplant(ation)? of hair|ปลูกผม|ปลูกคิ้ว|ปลูกหนวด|ปลูกเครา|\b\d[\d,]*\s*grafts?\b|กราฟ|\bFUE\b|\bFUT\b|\bDHI\b|eyebrow (hair )?transplant|beard transplant/i;
const NOT_EVIDENCE = /without\s*hair\s*transplant|withouthairtransplant|fat graft/i;
function hasTransplantEvidence(text) {
  const t = String(text || "");
  return TRANSPLANT_EVIDENCE.test(t) && !NOT_EVIDENCE.test(t);
}
function scopeDecision(r, reviews) {
  const manual = SCOPE.exclude?.[r.place_id];
  if (manual) return { keep: false, reason: manual.reason };
  if (SCOPE.include?.[r.place_id]) return { keep: true }; // 사람이 확인하고 넣은 곳
  if (TRANSPLANT_CATEGORIES.has(String(r.category || "").trim().toLowerCase())) return { keep: true };
  if (hasTransplantEvidence(r.name)) return { keep: true };
  if (reviews.some((rv) => hasTransplantEvidence(rv.text))) return { keep: true };
  return { keep: false, reason: `auto: Google category "${r.category || "none"}" and no transplant mention in name or reviews` };
}

// ── Technique tags (2026-11-17) ─────────────────────────────────────────────
// CSV 의 procedures 열은 업스트림 기본값이라 145곳 중 89곳이 똑같이 "FUE,DHI" 였다.
// 근거가 있을 때만 태그한다: 클리닉 이름, 그 클리닉 리뷰 본문, 클리닉 웹사이트에 공개된
// 가격(data/hair_published_prices.json — 기법별, 원문 URL 있음). 근거 없으면 태그 없음.
const TECHNIQUES = [
  ["FUE", /\bFUE\b/i],
  ["DHI", /\bDHI\b/],
  ["FUT", /\bFUT\b|strip (method|surgery|technique)/i],
  ["PRP", /\bPRP\b/],
  ["SMP", /\bSMP\b|micro\s*pigmentation/i],
  ["Eyebrow transplant", /eyebrow (hair )?transplant|ปลูกคิ้ว/i],
  ["Beard transplant", /beard transplant|ปลูกหนวด|ปลูกเครา/i],
];
const PRICES = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "hair_published_prices.json"), "utf-8"));
function techniquesFor(name, reviews, slug) {
  const priceText = PRICES.entries.filter((p) => p.slug === slug).map((p) => `${p.technique} ${p.note_en}`).join(" ");
  const texts = [name, priceText, ...reviews.map((rv) => rv.text || "")];
  return TECHNIQUES.filter(([, re]) => texts.some((t) => re.test(t) && !/fat graft/i.test(t))).map(([label]) => label);
}

// ── Representative review (2026-11-17) ──────────────────────────────────────
// 카드에 뜨는 한 줄 리뷰. 업스트림 top_review_text 는 "가본 적은 없지만 허위 정보다"·
// "이식하러 간 게 아니라 친구 따라갔다" 같은 리뷰를 골랐다. 이제: 본인이 직접 진료·시술을
// 받은 리뷰를 우선, 안 가본 사람·동행자·환자 아닌 사람의 리뷰는 대표로 쓰지 않는다.
const NOT_FIRSTHAND = new RegExp([
  "haven[’']?t (been|visited|gone)", "have not (been|visited)", "never (been|visited|went)",
  "didn[’']?t (come|go) (here )?for", "did not (come|go) (here )?for", "wasn[’']?t the patient",
  "haven[’']?t had (my|the|a|any)", "have not had (my|the|a|any)", "not (yet )?had (my|the) (procedure|surgery|transplant)", "yet to (have|get|do)", "ไม่เคยไป", "ไม่ได้ไป",
].join("|"), "i");
// 동행 표현은 본인 시술 서술("I had…", "my procedure")이 없을 때만 비(非)환자로 본다 —
// "의사를 데려왔다(brought my personal doctor)"는 본인 환자 리뷰였다.
const SELF_TREATED = /\bI (had|got|did|underwent|received)\b|\bmy (own )?(procedure|surgery|transplant|operation|grafts?|results?|hairline)\b|after the (procedure|surgery|operation)/i;
const COMPANION = /accompan(y|ied|ying)|went with (a|my) (friend|wife|husband|brother|partner)|brought my|took my (mother|father|mom|dad|aunt|uncle|friend|wife|husband)|on behalf of|พาเพื่อน|พาแม่|พาพ่อ/i;
const HEARSAY_HOSTILE = /misrepresent|false information|fake (reviews?|clinic)|\bscam\b|\bfraud\b/i;
// 챗봇이 써 준 리뷰를 그대로 붙여 넣은 흔적("Sure! Here's a sincere and natural-sounding review…").
const GENERATED = /here[’']?s an? [^.!?]{0,40}review|natural-sounding review|as an ai\b/i;
const FIRST_PERSON_TREATMENT = /\b(I|my|me)\b[^.!?]{0,80}\b(had|got|did|done|underwent|surgery|procedure|transplant|grafts?|result|treatment|operation|hairline)\b|ผม(ทำ|ปลูก)|ทำ(ที่นี่|มา)/i;
const TREATMENT_WORDS = /transplant|graft|FUE|DHI|FUT|surgery|procedure|hairline|ปลูก|กราฟ|result|treatment|consult/i;
function isFirsthand(text) {
  const t = String(text || "");
  if (COMPANION.test(t) && !SELF_TREATED.test(t)) return false;
  return !NOT_FIRSTHAND.test(t) && !HEARSAY_HOSTILE.test(t) && !GENERATED.test(t);
}
function pickRepresentativeReview(reviews) {
  let best = null;
  let bestScore = -Infinity;
  for (const rv of reviews) {
    const t = String(rv.text || "").replace(/^\s*\[Shortened for Google review\]\s*/i, "").trim();
    if (t.length < 40 || !isFirsthand(t)) continue;
    const rating = num(rv.rating, 0);
    if (rating > 0 && rating < 4) continue; // 대표 문장은 칭찬·비판 한 줄 요약이 아니라 경험담. 저평점은 클리닉 페이지 리뷰 목록에 그대로 남는다.
    let s = 0;
    if (hasTransplantEvidence(t)) s += 4;
    if (FIRST_PERSON_TREATMENT.test(t)) s += 3;
    if (TREATMENT_WORDS.test(t)) s += 1;
    if (t.length >= 80 && t.length <= 400) s += 1;
    if (s > bestScore) { bestScore = s; best = t; }
  }
  // 경험담 신호가 하나도 없는 리뷰("Good service")만 남으면 비워 둔다 — 틀린 대표보다 없는 게 낫다.
  return bestScore >= 1 ? best : "";
}

// "Suspected viral / ad" heuristic: rating high + reviews low + no diversity + no website
// (i.e., looks like astroturfed listings.)
function isSuspectedViral(c) {
  const r = num(c.rating);
  const rc = num(c.review_count);
  const sources = [
    num(c.reviews_scraped_count) > 0,
    num(c.photos_count) > 0,
    num(c.videos_count) > 0,
    !!c.website_main_content,
    !!c.bookimed_slug,
  ].filter(Boolean).length;
  // Red flags: perfect rating but low volume + only 1 source signal
  const suspectedAdRating = r >= 4.9 && rc < 8;
  const lowDiversity = sources <= 1;
  return suspectedAdRating && lowDiversity;
}

// Garbage name patterns — upstream is_hair_relevant tagging includes false-positives
// like detox resorts, rehab centers, women-only clinics, cell-therapy centers, raw "Procedure:" entries.
const BAD_NAME_PATTERNS = [
  /^procedure:/i,
  /^visit\s/i,
  /detox resort/i,
  /rehabilitation/i,
  /cell therapy/i,
  /center for women/i,
  /women['']s? (only|clinic|center)/i,
  /natural resort/i,
  /yoga retreat/i,
  /wellness resort/i,
  /methylation/i,
];

function isBadName(name) {
  const n = String(name || "").trim();
  if (!n || n.length < 3) return true;
  return BAD_NAME_PATTERNS.some((re) => re.test(n));
}

// For Bookimed-only entries (no Google place_id), require hair keywords in name or procedures.
// Bookimed category alone is unreliable — wellness clinics get miscategorized as "Hair Transplant".
const HAIR_KEYWORDS = /hair|transplant|ผม|โกร|hair loss|fue|fut|prp|hairline|scalp|ศีรษะล้าน|ปลูกผม/i;
function isHairRelevantStrict(r) {
  if (!r.place_id.startsWith("bm_")) return true; // Google Maps data — trust existing flag
  const text = `${r.name} ${r.procedures || ""}`;
  return HAIR_KEYWORDS.test(text);
}

function normalizeCity(city, address) {
  const c = String(city || "").trim();
  if (c && c.toLowerCase() !== "nan" && c.toLowerCase() !== "null") return c;
  const a = String(address || "");
  const map = [
    ["Bangkok", /Bangkok|กรุงเทพ|กทม/i],
    ["Chiang Mai", /Chiang Mai|เชียงใหม่/i],
    ["Phuket", /Phuket|ภูเก็ต/i],
    ["Pattaya", /Pattaya|พัทยา/i],
    ["Khon Kaen", /Khon Kaen|ขอนแก่น/i],
    ["Udon Thani", /Udon Thani|อุดร/i],
    ["Hua Hin", /Hua Hin|หัวหิน/i],
    ["Koh Samui", /Koh Samui|Samui|เกาะสมุย|สมุย/i],
  ];
  for (const [label, re] of map) if (re.test(a)) return label;
  return "Bangkok"; // default — most data is BKK
}

// Partners — 명시적 목록(data/partners.json). 2026-11-17 이전엔 Trust Score 상위 3곳에
// 자동으로 붙였다("for demo"). 점수 공식이 바뀌면 파트너가 바뀌는 구조라 목록으로 뺐다.
const PARTNERS = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "partners.json"), "utf-8"));
const partnerIds = new Set((PARTNERS.partners || []).map((p) => p.id));
const scopeExcluded = [];

const clinics = rows
  .filter((r) => r.name && r.place_id)
  .filter((r) => !isBadName(r.name))
  .filter((r) => !optOutSet.has(String(r.place_id || "").toLowerCase()) &&
                 !optOutSet.has(String(r.bookimed_slug || "").toLowerCase()))
  .filter((r) => {
    const d = scopeDecision(r, safeJson(r.reviews_json, []));
    if (!d.keep) scopeExcluded.push({ id: r.place_id, name: r.name, reason: d.reason, partner: partnerIds.has(r.place_id) });
    return d.keep;
  })
  .map((r, i) => {
    const reviews = safeJson(r.reviews_json, []);
    const photos = safeJson(r.photo_urls_json, []);
    const videos = safeJson(r.videos_json, []);
    const slug = slugify(`${r.name}-${r.place_id.slice(-6)}`);
    return {
      // Identity
      id: r.place_id,
      slug,
      name: r.name,
      // Geo
      address: (r.address || "").trim(),
      city: normalizeCity(r.city, r.address),
      // Google
      rating: num(r.rating) || null,
      review_count: num(r.review_count) || null,
      phone: r.phone || "",
      website: r.website || "",
      category: r.category || "",
      google_maps_url: r.google_maps_url || "",
      // Bookimed (affiliate)
      bookimed_slug: r.bookimed_slug || "",
      bookimed_url: r.bookimed_url || "",
      bookimed_price_from: r.bookimed_price_from || "",
      // Reviews (truncated for JSON weight)
      reviews_scraped_count: num(r.reviews_scraped_count) || 0,
      avg_scraped_rating: num(r.avg_scraped_rating) || null,
      top_review_text: pickRepresentativeReview(reviews).slice(0, 600),
      top_review_source: "google",
      reviews_sample: reviews.slice(0, 6).map((rv) => ({
        source: rv.source || "google",
        reviewer: (rv.reviewer || "").slice(0, 60),
        rating: num(rv.rating, null),
        date: (rv.date || "").slice(0, 20),
        text: (rv.text || "").slice(0, 400),
        ...(isFirsthand(rv.text) ? {} : { not_firsthand: true }),
      })),
      // Photos
      photos_count: photos.length,
      top_photo_url: r.top_photo_url || photos[0] || "",
      photos_sample: photos.slice(0, 8),
      // Videos
      videos_count: videos.length,
      top_video_id: r.top_video_id || (videos[0] && videos[0].video_id) || "",
      top_video_title: r.top_video_title || "",
      videos_sample: videos.slice(0, 3).map((v) => ({
        video_id: v.video_id,
        title: (v.title || "").slice(0, 200),
        channel: v.channel || "",
      })),
      // Website
      website_email: r.website_email || "",
      website_facebook: r.website_facebook || "",
      website_instagram: r.website_instagram || "",
      website_line_id: r.website_line_id || "",
      // Signals
      procedures: techniquesFor(r.name, reviews, slug),
      languages: {
        ko: r.is_korean_friendly === "True",
        en: r.is_english_friendly === "True",
        zh: r.is_chinese_friendly === "True",
        ar: r.is_arabic_friendly === "True",
      },
      is_hair_relevant: r.is_hair_relevant === "True",
      _hair_strict: isHairRelevantStrict(r),
      // Source counts (badge data)
      source_badges: {
        google_reviews: num(r.reviews_scraped_count) || 0,
        photos: num(r.photos_count) || 0,
        videos: num(r.videos_count) || 0,
        bookimed: r.bookimed_slug ? 1 : 0,
        website: r.website_main_content ? 1 : 0,
      },
      // Computed
      trust_score: trustScore(r),
      _adj_rating: adjustedRating(r),
      is_suspected_viral: isSuspectedViral(r),
      is_partner: partnerIds.has(r.place_id),
    };
  })
  .filter((c) => c.is_hair_relevant && c._hair_strict)
  // 동점이면 보정 평점 → 리뷰 수 순. 사이트의 정렬은 전부 안정 정렬이라 이 순서가 유지된다.
  .sort((a, b) => b.trust_score - a.trust_score || b._adj_rating - a._adj_rating || (b.review_count ?? 0) - (a.review_count ?? 0))
  .map(({ _hair_strict, _adj_rating, ...c }) => c);

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(
  OUT_FILE,
  JSON.stringify(
    {
      generated_at: new Date().toISOString(),
      total: clinics.length,
      avg_trust: clinics.length > 0 ? Math.round(clinics.reduce((s, c) => s + c.trust_score, 0) / clinics.length) : 0,
      clinics,
    },
    null,
    0
  ),
  "utf-8"
);
console.log(`[build-data] wrote ${clinics.length} clinics → ${OUT_FILE}`);
console.log(`[build-data] suspected viral: ${clinics.filter((c) => c.is_suspected_viral).length}`);
console.log(`[build-data] partners listed: ${clinics.filter((c) => c.is_partner).length} / ${partnerIds.size} in data/partners.json`);
console.log(`[build-data] not a hair-transplant business, dropped: ${scopeExcluded.length}`);
for (const x of scopeExcluded) console.log(`  - ${x.partner ? "[PARTNER] " : ""}${x.name} — ${x.reason}`);
const techCount = {};
for (const c of clinics) for (const t of c.procedures) techCount[t] = (techCount[t] || 0) + 1;
console.log(`[build-data] technique tags (evidence-based): ${JSON.stringify(techCount)}; untagged: ${clinics.filter((c) => c.procedures.length === 0).length}`);

// slug_history.json 유지 — append-only. 2026-07-31 이전엔 이 파일을 읽는 코드가
// 어디에도 없었고(완전한 dead code), 애초에 이걸 쓰는 스크립트도 없어서 145개
// 항목이 전부 "지금 이 순간의 스냅샷"이었음 — 데이터 갱신마다 클리닉이
// 빠지거나 이름이 바뀌면 그 URL을 기록할 데가 없어 조용히 고아가 됐고,
// 구글은 여전히 그 옛 URL로 사람을 보내(예: "warodom clinic reviews" 159
// 노출) 항상 404였음. 이제 매 빌드마다: ① 현재 살아있는 클리닉은 슬러그를
// 계속 누적(절대 지우지 않음) ② 더 이상 안 보이는 클리닉은 active:false로
// 표시만(항목 자체는 유지) — next.config.mjs의 redirects()가 이 파일을 읽어
// 옛 슬러그 → 새 슬러그(살아있으면) 또는 도시 페이지(문 닫았으면)로 301.
const SLUG_HISTORY_FILE = path.join(process.cwd(), "data", "slug_history.json");
let slugHistory = {};
if (fs.existsSync(SLUG_HISTORY_FILE)) {
  try {
    slugHistory = JSON.parse(fs.readFileSync(SLUG_HISTORY_FILE, "utf-8"));
  } catch (err) {
    console.warn(`[build-data] failed to parse ${SLUG_HISTORY_FILE}, starting fresh:`, err.message);
  }
}
const liveIds = new Set();
for (const c of clinics) {
  liveIds.add(c.id);
  const entry = slugHistory[c.id];
  if (!entry) {
    slugHistory[c.id] = { slugs: [c.slug], city: c.city, active: true };
  } else {
    entry.active = true;
    entry.city = c.city;
    if (!entry.slugs.includes(c.slug)) entry.slugs.push(c.slug);
  }
}
for (const [id, entry] of Object.entries(slugHistory)) {
  if (!liveIds.has(id)) entry.active = false;
}
fs.mkdirSync(path.dirname(SLUG_HISTORY_FILE), { recursive: true });
fs.writeFileSync(SLUG_HISTORY_FILE, JSON.stringify(slugHistory), "utf-8");
const newlyGone = Object.values(slugHistory).filter((e) => !e.active).length;
console.log(`[build-data] slug_history: ${Object.keys(slugHistory).length} tracked, ${newlyGone} inactive`);
