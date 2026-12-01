// 공급사 무료 등재 — "손님이 쓰고, 우리는 텔레그램에서 승인만" 흐름의 공용 코드.
//
// 흐름 (2026-11-16 설계):
//   1. /for-suppliers 폼 제출 → functions/api/inquiry.ts 가 KV 에 pending:<id> 저장,
//      텔레그램 알림에 승인·거절 링크를 단다.
//   2. 링크는 GET 이면 확인 화면만 보여준다 (텔레그램이 링크 미리보기로 GET 을
//      날리므로, GET 이 상태를 바꾸면 미리보기만으로 승인돼 버린다). 화면의 버튼이
//      POST 로 실제 처리한다 — functions/api/approve.ts.
//   3. 승인되면 live:<id> 가 생기고, functions/supplier/_middleware.ts 가 그 id 의
//      /supplier/<id> 를 서버에서 바로 그려준다. 빌드·배포 없이 공개된다.
//   4. 다음 정기 빌드 전에 scripts/pull_live_listings.py 가 live:* 를
//      data/manual_suppliers.json 으로 가져가, 정적 페이지로 흡수된다.
//
// 보안: 손님이 입력한 모든 값은 신뢰하지 않는다. HTML 에 넣을 땐 esc(), URL 은
// safeUrl() 로 http(s) 만 통과시킨다. 승인 링크는 APPROVE_SECRET 으로 HMAC 서명한다.
// 비밀키는 Cloudflare Pages 환경변수에만 둔다 (inquiry.ts 상단의 토큰 탈취 이력 참고).

export interface ListingEnv {
  LISTINGS?: KVNamespace;
  APPROVE_SECRET?: string;
}

export type ListingRecord = {
  id: string;
  name: string;
  primary_type: string;
  address: string;
  city: string;
  city_label: string;
  phone: string;
  website: string;
  categories: string[];
  raw_categories: string[];
  verified: false;
  dbd: null;
  supplier_about: string;
  certs?: string;
  oem_odm?: string;
  // 2026-11-26 폼 개편으로 추가. 전부 공급사 진술값.
  photos?: string[];          // /api/listing-photo?id=…&n=… (KV photo:<id>:<n>)
  line_id?: string;
  year_established?: string;
  employees?: string;
  moq?: string;
  capacity?: string;
  export_markets?: string[];
  source: string;
  submitted_at: string;
  _contact?: { name: string; email: string };
  _approved_at?: string;
};

const enc = new TextEncoder();

async function hmacHex(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export type Action = "approve" | "reject";

export async function signAction(secret: string, id: string, action: Action): Promise<string> {
  return (await hmacHex(secret, `${action}:${id}`)).slice(0, 40);
}

export async function verifyAction(secret: string, id: string, action: Action, sig: string): Promise<boolean> {
  const want = await signAction(secret, id, action);
  if (sig.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

export function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export function safeUrl(u: string): string {
  const t = (u || "").trim();
  if (!t) return "";
  const withScheme = /^https?:\/\//i.test(t) ? t : /^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(t) ? `https://${t}` : "";
  if (!withScheme) return "";
  try {
    const url = new URL(withScheme);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "";
  } catch {
    return "";
  }
}

export function telHref(phone: string): string {
  const d = phone.replace(/[^+\d]/g, "");
  return d.length >= 6 ? `tel:${d}` : "";
}

/** LINE ID → 친구추가 링크. 공식계정(@…)과 개인 ID 의 주소 형식이 다르다. */
export function lineHref(id: string): string {
  const t = (id || "").trim().replace(/\s+/g, "");
  if (!/^@?[\w.-]{2,40}$/.test(t)) return "";
  return t.startsWith("@") ? `https://line.me/R/ti/p/${encodeURIComponent(t)}` : `https://line.me/ti/p/~${encodeURIComponent(t)}`;
}

// ── 사진 ────────────────────────────────────────────────────────────
// KV 값 하나에 사진 하나 (photo:<id>:<n>). 폼이 브라우저에서 1600px JPEG 로 줄여 보내므로
// 보통 200~500KB. 대기 중엔 60일 TTL, 승인 때 TTL 없이 다시 쓴다(approve.ts).
export const MAX_PHOTOS = 6;
// 무료 등재 신청의 최소 사진 수 (2026-12-01). 폼(components/FreeListingForm.tsx)과 같은 값.
export const MIN_PHOTOS = 2;
export const MAX_PHOTO_BYTES = 1_500_000;
export const photoKey = (id: string, n: number) => `photo:${id}:${n}`;
export const photoPath = (id: string, n: number) => `/api/listing-photo?id=${encodeURIComponent(id)}&n=${n}`;

/** 매직바이트로 실제 이미지인지 본다 (Content-Type 은 손님이 정한 값이라 믿지 않는다). */
export function sniffImage(b: Uint8Array): string | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length > 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  return null;
}

export function slugify(name: string): string {
  const s = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/g, "");
  return s || "company";
}

/** "Samut Prakan" → samut_prakan (lib/cityNorm.ts 의 canonical slug 형태). 모르는 값도 그대로 형태만 맞춘다. */
export function provinceSlug(p: string): string {
  return p.toLowerCase().replace(/province/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

export function guessCategories(products: string, name: string): string[] {
  const t = `${products} ${name}`.toLowerCase();
  const out = new Set<string>(["manufacturer"]);
  const rules: [RegExp, string][] = [
    [/food|ginger|sauce|snack|beverage|rice|noodle|frozen|seafood|fruit|spice/, "food_mfg"],
    [/auto|automotive|vehicle|car part|motorcycle/, "auto_parts"],
    [/electronic|pcb|circuit|semiconductor|cable/, "electronics"],
    [/chemical|coating|paint|resin/, "chemical"],
    [/plastic|injection|mold|moulding/, "plastic"],
    [/steel|metal|stamping|casting|forging|welding/, "steel"],
    [/machining|cnc|lathe|precision/, "machining"],
    [/packag|carton|bottle|label/, "packaging"],
    [/rubber|latex/, "rubber"],
    [/textile|fabric|garment|apparel|yarn/, "textile"],
    [/machinery|machine|equipment/, "machinery"],
    [/logistic|freight|forwarding|transport/, "logistics"],
    [/warehouse|storage/, "warehouse"],
  ];
  for (const [re, c] of rules) if (re.test(t)) out.add(c);
  return [...out];
}

const CAT_LABEL: Record<string, string> = {
  manufacturer: "Manufacturer", auto_parts: "Auto Parts Manufacturer", factory: "Factory",
  warehouse: "Warehouse", logistics: "Logistics", food_mfg: "Food Manufacturer",
  electronics: "Electronics Manufacturer", chemical: "Chemical Manufacturer",
  plastic: "Plastic Fabrication", steel: "Steel & Metal", machining: "Machining / Mechanical",
  equipment: "Industrial Equipment", packaging: "Packaging", rubber: "Rubber",
  textile: "Textile", machinery: "Machinery", exporter: "Exporter",
};

const STYLE = `
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin:0; background:#fafaf7; color:#1c1917; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif; line-height:1.55; }
  header { background:#fff; border-bottom:1px solid #e7e5e4; }
  header .in, main { max-width:760px; margin:0 auto; padding:0 16px; }
  header .in { display:flex; align-items:center; justify-content:space-between; height:56px; }
  header a { color:#0f766e; font-weight:800; text-decoration:none; }
  main { padding-top:28px; padding-bottom:64px; }
  .crumb { font-size:13px; color:#78716c; margin-bottom:10px; }
  .crumb a { color:#78716c; }
  h1 { font-size:30px; line-height:1.15; margin:0 0 6px; }
  .loc { color:#57534e; margin:0 0 18px; }
  .card { background:#fff; border:1px solid #e7e5e4; border-radius:16px; padding:20px; margin-bottom:16px; }
  .btns { display:flex; flex-wrap:wrap; gap:10px; margin-top:4px; }
  .btn { display:inline-block; padding:11px 18px; border-radius:10px; font-weight:700; text-decoration:none; font-size:15px; }
  .p { background:#0f766e; color:#fff; } .s { border:1px solid #d6d3d1; color:#1c1917; background:#fff; }
  .chips { display:flex; flex-wrap:wrap; gap:8px; margin:0 0 16px; padding:0; list-style:none; }
  .chips a { display:inline-block; background:#fffbeb; border:1px solid #fde68a; color:#78350f; border-radius:999px; padding:4px 12px; font-size:13px; font-weight:700; text-decoration:none; }
  h2 { font-size:13px; text-transform:uppercase; letter-spacing:.06em; color:#78716c; margin:0 0 8px; }
  .note { font-size:13px; color:#78716c; }
  dl { margin:0; display:grid; grid-template-columns:130px 1fr; gap:8px 12px; }
  dt { color:#78716c; font-size:14px; } dd { margin:0; word-break:break-word; }
  .gal { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin:0 0 16px; }
  .gal a { display:block; border-radius:12px; overflow:hidden; background:#e7e5e4; aspect-ratio:4/3; }
  .gal a:first-child { grid-column:1 / -1; aspect-ratio:16/9; }
  .gal img { width:100%; height:100%; object-fit:cover; display:block; }
  .line { background:#06c755; color:#fff; }
  .tags { display:flex; flex-wrap:wrap; gap:6px; }
  .tags span { background:#f5f5f4; border:1px solid #e7e5e4; border-radius:999px; padding:2px 10px; font-size:13px; }
  @media (max-width:520px){ dl { grid-template-columns:1fr; gap:2px 0; } dd { margin-bottom:8px; } }
`;

export function renderListingPage(r: ListingRecord, origin: string): string {
  const tel = telHref(r.phone);
  const site = safeUrl(r.website);
  const line = lineHref(r.line_id || "");
  const photos = (r.photos || []).filter((p) => p.startsWith("/api/listing-photo?"));
  const tags = (xs: string[]) => `<div class="tags">${xs.map((x) => `<span>${esc(x)}</span>`).join("")}</div>`;
  const cats = (r.categories || []).filter((c) => CAT_LABEL[c]);
  const title = `${r.name} — ${r.city_label || "Thailand"} | Thai Supply Hub`;
  const desc = (r.supplier_about || `${r.name}, ${r.primary_type} in ${r.city_label}, Thailand.`).slice(0, 155);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,follow">
<link rel="canonical" href="${esc(origin)}/supplier/${esc(r.id)}">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${photos[0] ? `<meta property="og:image" content="${esc(origin + photos[0])}">` : ""}
<style>${STYLE}</style>
</head>
<body>
<header><div class="in"><a href="/">thaisupplyhub</a><a href="/for-suppliers" style="font-weight:600;font-size:14px">For suppliers</a></div></header>
<main>
  <div class="crumb"><a href="/">Home</a> › ${r.city ? `<a href="/city/${esc(r.city)}">${esc(r.city_label)}</a> › ` : ""}${esc(r.name)}</div>
  <h1>${esc(r.name)}</h1>
  <p class="loc">${esc(r.primary_type)}${r.city_label ? ` · ${esc(r.city_label)}, Thailand` : ""}</p>
  ${cats.length ? `<ul class="chips">${cats.map((c) => `<li><a href="/c/${esc(c)}">${esc(CAT_LABEL[c])}</a></li>`).join("")}</ul>` : ""}
  ${photos.length ? `<div class="gal">${photos.map((p, i) => `<a href="${esc(p)}" target="_blank" rel="noopener"><img src="${esc(p)}" alt="${esc(r.name)} — photo ${i + 1}" loading="${i ? "lazy" : "eager"}"></a>`).join("")}</div>` : ""}
  <div class="card">
    <h2>Contact the factory directly</h2>
    <div class="btns">
      ${tel ? `<a class="btn p" href="${esc(tel)}">Call ${esc(r.phone)}</a>` : ""}
      ${line ? `<a class="btn line" href="${esc(line)}" rel="nofollow noopener" target="_blank">LINE ${esc(r.line_id)}</a>` : ""}
      ${site ? `<a class="btn s" href="${esc(site)}" rel="nofollow noopener" target="_blank">Visit website</a>` : ""}
      <a class="btn s" href="/contact">Send a quote request</a>
    </div>
  </div>
  ${r.supplier_about ? `<div class="card"><h2>What they make</h2><p style="margin:0">${esc(r.supplier_about)}</p></div>` : ""}
  <div class="card">
    <h2>Details</h2>
    <dl>
      <dt>Location</dt><dd>${esc(r.address || r.city_label)}</dd>
      ${r.oem_odm ? `<dt>OEM / ODM</dt><dd>${esc(r.oem_odm)}</dd>` : ""}
      ${r.moq ? `<dt>Minimum order</dt><dd>${esc(r.moq)}</dd>` : ""}
      ${r.capacity ? `<dt>Capacity</dt><dd>${esc(r.capacity)}</dd>` : ""}
      ${r.export_markets?.length ? `<dt>Exports to</dt><dd>${tags(r.export_markets)}</dd>` : ""}
      ${r.certs ? `<dt>Certifications</dt><dd>${tags(r.certs.split(/\s*,\s*/).filter(Boolean))}<span class="note">Stated by the company, not checked by us.</span></dd>` : ""}
      ${r.year_established ? `<dt>Established</dt><dd>${esc(r.year_established)}</dd>` : ""}
      ${r.employees ? `<dt>Employees</dt><dd>${esc(r.employees)}</dd>` : ""}
    </dl>
  </div>
  <p class="note">Listing submitted by the company and reviewed by Thai Supply Hub. It is not yet matched to the DBD company registry, so no Verified badge is shown. Details are stated by the company.</p>
</main>
</body>
</html>`;
}

export function confirmPage(title: string, body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)}</title><style>${STYLE}
  form{display:inline} button{font:inherit;cursor:pointer;border:0} .danger{background:#b91c1c;color:#fff}
  </style></head><body><header><div class="in"><a href="/">thaisupplyhub</a><span style="font-size:13px;color:#78716c">Admin</span></div></header><main>${body}</main></body></html>`;
}
