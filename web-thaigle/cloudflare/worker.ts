// thaigle.com on Cloudflare Workers (free plan), since 2026-11-08.
//
// Every page is a prerendered file in .cf-dist (scripts/cf-export.mjs), and
// Cloudflare serves those without running this script at all — that is what
// keeps the site inside the free plan's 100K requests/day. This Worker runs
// only when no file matches: the API routes, prerendered redirects, the
// upper-case URL fixer (formerly middleware.ts), and 404s. It also carries the
// daily IndexNow cron that used to be a Vercel cron.
//
// Ports of the old Next route handlers keep their behaviour; the comments in
// git history (app/api/**/route.ts) explain the why of each.

import { searchPlaces } from "../lib/search";
import { slugifySegment } from "../lib/slug";
import REDIRECTS from "./redirects.json";

interface Env {
  ASSETS: { fetch(input: Request | string, init?: RequestInit): Promise<Response> };
  CRON_SECRET?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  ADMIN_PASSCODE?: string;
  INSTAGRAM_APP_TOKEN?: string;
}

const SITE = "https://www.thaigle.com";
const BRAND = "Thaigle";
const ACCENT = "#f97316";
const ADMIN_EMAIL = "chillanel22@gmail.com";
const INDEXNOW_KEY = "5a0f5c4a831c592c1e29749b83d79299";
const NICHE_LABELS: Record<string, string> = {
  // Mirrors NICHES in lib/niches.ts (not imported: that module reads the
  // niche databases from disk).
  "muay-thai": "Muay Thai", spa: "Spa & Massage", wellness: "Wellness", "yoga-pilates": "Yoga & Pilates",
  cooking: "Cooking Classes", coworking: "Coworking", diving: "Diving",
};

const redirects = REDIRECTS as unknown as Record<string, [string, number]>;

function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store, must-revalidate", ...extra },
  });
}

function clientIp(req: Request): string {
  return req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
}

// Per-isolate, like the per-instance Map it replaces: a speed bump, not a wall.
function limiter(max: number, windowMs = 60_000) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (ip: string): boolean => {
    const now = Date.now();
    for (const [k, e] of hits) if (now > e.resetAt) hits.delete(k);
    const e = hits.get(ip);
    if (!e || now > e.resetAt) {
      hits.set(ip, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (e.count >= max) return false;
    e.count++;
    return true;
  };
}
const reportLimit = limiter(5);
const resolveLimit = limiter(10);

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function telegram(env: Env, text: string) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, parse_mode: "HTML" }),
    });
    if (!res.ok) console.error("[thaigle] telegram delivery failed", res.status, await res.text());
  } catch (err) {
    console.error("[thaigle] telegram delivery threw", err);
  }
}

// ── /api/report ─────────────────────────────────────────────────────────
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REQUEST_TYPE_EMOJI: Record<string, string> = {
  correction: "✏️", closed: "🚫", removal: "⚠️", response: "💬", copyright: "©️", pdpa: "🔒", other: "❓",
};

async function report(req: Request, env: Env): Promise<Response> {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!reportLimit(clientIp(req))) return json({ error: "Rate limit exceeded" }, 429);
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const { type, businessName, pageUrl, contactName, contactEmail, requestType, description } = body as Record<string, string | undefined>;
    if (typeof contactEmail !== "string" || typeof description !== "string" || !EMAIL_RE.test(contactEmail)) {
      return json({ error: "Missing or invalid required fields" }, 400);
    }
    const opt = (v: unknown) => v === undefined || typeof v === "string";
    if (!opt(businessName) || !opt(pageUrl) || !opt(contactName) || !opt(requestType) || typeof type !== "string") {
      return json({ error: "Invalid field type" }, 400);
    }
    if (description.length > 5000 || contactEmail.length > 320 || (businessName?.length ?? 0) > 300 || (pageUrl?.length ?? 0) > 2000 || (contactName?.length ?? 0) > 200) {
      return json({ error: "Field too long" }, 400);
    }
    const label = type === "report" ? "Report" : "Takedown";
    const subject = encodeURIComponent(`[Thaigle ${label}] ${businessName || pageUrl || "Unknown"}`);
    const emailBody = encodeURIComponent(
      `Type: ${requestType || type}\nBusiness: ${businessName || "-"}\nPage: ${pageUrl || "-"}\n` +
      `From: ${contactName || "-"} <${contactEmail}>\n\nDescription:\n${description}\n\n` +
      `Submitted: ${new Date().toISOString()}\nReply to: ${contactEmail}`,
    );
    console.log("[thaigle-report]", JSON.stringify({ type, businessName, pageUrl, contactName, contactEmail, requestType, description, ts: new Date().toISOString(), ip: clientIp(req) }));
    const emoji = REQUEST_TYPE_EMOJI[requestType ?? ""] ?? "📩";
    await telegram(env,
      `${emoji} <b>Thaigle ${label}</b>\n` +
      `Type: ${escapeHtml(requestType ?? type)}\n` +
      `Business: ${escapeHtml(businessName || "-")}\n` +
      `Page: ${escapeHtml(pageUrl || "-")}\n` +
      `From: ${escapeHtml(contactName || "-")} (${escapeHtml(contactEmail)})\n\n` +
      escapeHtml(description).slice(0, 3500));
    return json({ ok: true, mailtoUrl: `mailto:${ADMIN_EMAIL}?subject=${subject}&body=${emailBody}` });
  } catch {
    return json({ error: "Server error" }, 500);
  }
}

// ── /api/resolve-link ───────────────────────────────────────────────────
function extractPlaceCandidates(text: string): string[] {
  const out: string[] = [];
  for (const tag of text.match(/#[\w฀-๿]+/g) ?? []) {
    const c = tag.replace("#", "").trim();
    if (c.length >= 3 && !/^\d+$/.test(c)) out.push(c);
  }
  for (const m of text.match(/(?:at|@|📍|ที่)\s+([\w฀-๿\s]{3,30})/gi) ?? []) {
    const c = m.replace(/^(?:at|@|📍|ที่)\s+/i, "").trim().split(/[,.\n]/)[0].trim();
    if (c.length >= 3) out.push(c);
  }
  return [...new Set(out)].slice(0, 5);
}

async function fetchOembed(url: string, env: Env): Promise<string | null> {
  if (url.includes("tiktok.com")) {
    try {
      const res = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`, {
        headers: { "User-Agent": "Thaigle/1.0 (+https://thaigle.com)" },
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        const d = (await res.json()) as { title?: string; author_name?: string };
        return [d.title, d.author_name].filter(Boolean).join(" ");
      }
    } catch { /* fall through */ }
  }
  if (url.includes("instagram.com") && env.INSTAGRAM_APP_TOKEN) {
    try {
      const res = await fetch(
        `https://graph.facebook.com/v18.0/instagram_oembed?url=${encodeURIComponent(url)}&access_token=${env.INSTAGRAM_APP_TOKEN}`,
        { signal: AbortSignal.timeout(5000) },
      );
      if (res.ok) return ((await res.json()) as { title?: string }).title ?? null;
    } catch { /* fall through */ }
  }
  return null;
}

async function resolveLink(req: Request, env: Env): Promise<Response> {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!resolveLimit(clientIp(req))) return json({ error: "Rate limit exceeded" }, 429);
  let url: string;
  try {
    const body = (await req.json()) as { url?: unknown };
    url = typeof body.url === "string" ? body.url.trim() : "";
    if (!url || url.length > 2000 || !url.startsWith("http")) throw new Error("invalid");
  } catch {
    return json({ error: "Invalid URL" }, 400);
  }
  const fallback = "Please type the place name directly";
  if (url.includes("/login") || url.includes("accounts/login")) {
    return json({ status: "blocked", message: "Login required — cannot extract place", fallback });
  }
  const caption = await fetchOembed(url, env);
  if (!caption) return json({ status: "no_caption", message: "Could not extract caption from this link", fallback });
  const candidates = extractPlaceCandidates(caption);
  if (candidates.length === 0) {
    return json({ status: "no_candidates", caption: caption.slice(0, 200), message: "No place names found in caption", fallback });
  }
  const matches = candidates
    .flatMap((c) => searchPlaces(c, 3))
    .filter((m, i, arr) => arr.findIndex((x) => x.slug === m.slug) === i)
    .slice(0, 4);
  if (matches.length === 0) {
    console.log("[verification-queue]", JSON.stringify({ query: caption.slice(0, 200), url, candidates, timestamp: new Date().toISOString() }));
    return json({ status: "no_match", candidates, message: "Place not in our database yet — added to verification queue" });
  }
  return json({ status: "matched", candidates, matches, needsConfirmation: matches.length > 1 });
}

// ── /api/admin-auth ─────────────────────────────────────────────────────
const ADMIN_COOKIE = "thaigle_admin";

async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function adminAuth(req: Request, env: Env): Promise<Response> {
  const pass = env.ADMIN_PASSCODE ?? "";
  if (req.method === "GET") {
    if (!pass) return json({ unlocked: true });
    const cookie = (req.headers.get("cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(ADMIN_COOKIE + "="))?.slice(ADMIN_COOKIE.length + 1);
    return json({ unlocked: !!cookie && cookie === (await sha256Hex(`thaigle-admin-session:${pass}`)) });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!pass) return json({ ok: true });
  let code = "";
  try {
    const body = (await req.json()) as { code?: unknown };
    code = typeof body?.code === "string" ? body.code : "";
  } catch {
    return json({ ok: false }, 400);
  }
  if (code !== pass) return json({ ok: false }, 401);
  const token = await sha256Hex(`thaigle-admin-session:${pass}`);
  return json({ ok: true }, 200, {
    "Set-Cookie": `${ADMIN_COOKIE}=${token}; Path=/admin; Max-Age=604800; HttpOnly; Secure; SameSite=Strict`,
  });
}

// ── /api/badge/{niche}/{slug} ───────────────────────────────────────────
const escXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
type BadgeRow = [string, number | null, number, number, string, number];

async function badge(niche: string, rawSlug: string, req: Request, env: Env): Promise<Response> {
  const label = NICHE_LABELS[niche];
  if (!label) return new Response("Not found", { status: 404 });
  const res = await env.ASSETS.fetch(new Request(new URL(`/badge-data/${niche}`, req.url)));
  if (!res.ok) return new Response("Not found", { status: 404 });
  const rows = (await res.json()) as Record<string, BadgeRow>;
  let slug = rawSlug;
  try { slug = decodeURIComponent(rawSlug); } catch { /* keep raw */ }
  const row = rows[slug];
  if (!row) return new Response("Not found", { status: 404 });
  const [placeName, rating, rank, total, scope, trust] = row;
  const name = escXml(placeName.length > 34 ? placeName.slice(0, 33) + "…" : placeName);
  const rankLine = escXml(`#${rank} of ${total} in ${scope}`);
  const starsStr = rating ? "★".repeat(Math.round(rating)) + "☆".repeat(5 - Math.round(rating)) : "";
  const ratingStr = rating ? rating.toFixed(1) : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="120" viewBox="0 0 320 120">
  <rect width="320" height="120" rx="14" fill="#ffffff" stroke="#e5e2dd" stroke-width="1"/>
  <rect x="0" y="0" width="6" height="120" rx="3" fill="${ACCENT}"/>
  <circle cx="38" cy="38" r="18" fill="${ACCENT}"/>
  <text x="38" y="45" font-family="Arial, sans-serif" font-size="18" font-weight="800" fill="#ffffff" text-anchor="middle">T</text>
  <text x="26" y="70" font-family="Arial, sans-serif" font-size="9" font-weight="700" letter-spacing="1" fill="#9a9488">RANKED ON</text>
  <text x="26" y="82" font-family="Arial, sans-serif" font-size="13" font-weight="800" fill="#1a1a1a">${BRAND}</text>
  <text x="66" y="30" font-family="Arial, sans-serif" font-size="14" font-weight="800" fill="#1a1a1a">${name}</text>
  <text x="66" y="50" font-family="Arial, sans-serif" font-size="13" fill="#d97706">${starsStr}<tspan fill="#6b6558" font-size="11"> ${ratingStr}</tspan></text>
  <text x="66" y="68" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="${ACCENT}">${rankLine}</text>
  <text x="66" y="94" font-family="Arial, sans-serif" font-size="9" fill="#9a9488">${escXml(label)} · Trust Score ${trust}/100</text>
  <text x="66" y="108" font-family="Arial, sans-serif" font-size="9" fill="#9a9488">www.thaigle.com</text>
</svg>`;
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}

// ── IndexNow (cron 21:00 UTC = 04:00 Bangkok, and GET /api/cron/indexnow) ─
async function indexNow(env: Env, origin: string): Promise<{ submitted: number; batches: { status: number; count: number }[] }> {
  const res = await env.ASSETS.fetch(new Request(new URL("/sitemap.xml", origin)));
  if (!res.ok) {
    await telegram(env, `⚠️ <b>Thaigle IndexNow</b>\nsitemap.xml returned ${res.status} — nothing submitted.`);
    throw new Error(`sitemap ${res.status}`);
  }
  const xml = await res.text();
  const urlList: string[] = [];
  for (const part of xml.split("<loc>").slice(1)) {
    const end = part.indexOf("</loc>");
    if (end > 0) urlList.push(part.slice(0, end).trim().replace(/&amp;/g, "&"));
  }
  if (urlList.length === 0) {
    await telegram(env, "⚠️ <b>Thaigle IndexNow</b>\nsitemap had 0 URLs — nothing submitted.");
    throw new Error("empty sitemap");
  }
  const batches: { status: number; count: number }[] = [];
  for (let i = 0; i < urlList.length; i += 10_000) {
    const batch = urlList.slice(i, i + 10_000);
    const r = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: "www.thaigle.com", key: INDEXNOW_KEY, keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`, urlList: batch }),
    });
    batches.push({ status: r.status, count: batch.length });
  }
  const bad = batches.filter((b) => b.status !== 200 && b.status !== 202);
  await telegram(env, bad.length === 0
    ? `✅ <b>Thaigle IndexNow</b>\n${urlList.length.toLocaleString()} URLs submitted to Bing / Yandex / Naver / Seznam in ${batches.length} batch(es). (Cloudflare)`
    : `⚠️ <b>Thaigle IndexNow</b>\n${urlList.length.toLocaleString()} URLs attempted — ${bad.length} batch(es) rejected: ${bad.map((b) => b.status).join(", ")}`);
  return { submitted: urlList.length, batches };
}

// ── upper-case / escaped restaurant URLs (was middleware.ts) ────────────
function fixRestaurantPath(pathname: string): string | null {
  const parts = pathname.split("/");
  if (parts[1] !== "restaurants" || parts.length < 4) return null;
  let city: string, district: string;
  try {
    city = slugifySegment(decodeURIComponent(parts[2]));
    district = slugifySegment(decodeURIComponent(parts[3]));
  } catch {
    return null;
  }
  if ((city === parts[2] && district === parts[3]) || !city || !district) return null;
  parts[2] = city;
  parts[3] = district;
  return parts.join("/");
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const p = url.pathname;

    if (p.startsWith("/api/")) {
      if (p === "/api/report") return report(req, env);
      if (p === "/api/resolve-link") return resolveLink(req, env);
      if (p === "/api/admin-auth") return adminAuth(req, env);
      if (p === "/api/cron/indexnow") {
        if (!env.CRON_SECRET) return json({ error: "Server misconfigured" }, 500);
        if (req.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`) return json({ error: "Unauthorized" }, 401);
        try {
          return json(await indexNow(env, url.origin));
        } catch (err) {
          return json({ error: String(err) }, 500);
        }
      }
      const m = p.match(/^\/api\/badge\/([^/]+)\/([^/]+)$/);
      if (m && (req.method === "GET" || req.method === "HEAD")) return badge(m[1], m[2], req, env);
    }

    // Prerendered redirects (permanentRedirect()/redirect() in pages). Also
    // try without a trailing slash, the way Next matched them.
    const key = p.length > 1 && p.endsWith("/") ? p.slice(0, -1) : p;
    const r = redirects[key];
    if (r) return Response.redirect(new URL(r[0] + url.search, url.origin).toString(), r[1]);

    const fixed = fixRestaurantPath(p);
    if (fixed) {
      const to = new URL(url);
      to.pathname = fixed;
      return Response.redirect(to.toString(), 308);
    }

    // Anything else: the assets layer, which answers 404.html with a 404.
    return env.ASSETS.fetch(req);
  },

  async scheduled(_c: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) {
    ctx.waitUntil(indexNow(env, SITE).catch((err) => console.error("[thaigle-indexnow]", err)));
  },
};
