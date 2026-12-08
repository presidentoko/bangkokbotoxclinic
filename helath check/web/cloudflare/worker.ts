// bangkoktopclinic.com on Cloudflare Workers (free plan), since 2026-11-27.
//
// Every page is a prerendered file in .cf-dist (scripts/cf-export.mjs), and
// Cloudflare serves those without running this script. This Worker runs only
// when no file matches — plus /:locale/compare, which wrangler.jsonc routes
// here first so the legacy ?category= redirect can fire. It handles:
//   - next.config redirects (config-redirects.json, from routes-manifest)
//   - prerendered redirects (permanentRedirect() in pages)
//   - the hospital-slug rescue that used to be middleware.ts
//   - the API routes (ports of app/api/**/route.ts — git history has the why)
//   - 404s, via the assets layer's 404.html
//
// Moved off Vercel because the yunmin Hobby team was soft-blocked for
// fastOriginTransfer on 2026-11-25 (402 DEPLOYMENT_DISABLED until 12-25).

import { getAllPackages, getHospital, getHospitals, DATA_GENERATED_AT } from "../lib/db";
import { SLUG_REDIRECTS } from "../lib/slug-redirects";
import { RENAMED_HOSPITALS, MOVED_TO_GUIDE } from "../lib/hospital-redirects";
import { LOCALES } from "../lib/i18n";
import PRERENDERED from "./redirects.json";
import CONFIG from "./config-redirects.json";

interface Env {
  ASSETS: { fetch(input: Request | string, init?: RequestInit): Promise<Response> };
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
}

type Cond = { type: string; key: string; value?: string };
type ConfigRedirect = { source: string; regex: string; destination: string; status: number; has: Cond[]; missing: Cond[] };

const prerendered = PRERENDERED as unknown as Record<string, [string, number]>;
const configRules = (CONFIG as unknown as ConfigRedirect[]).map((r) => ({
  ...r,
  re: new RegExp(r.regex),
  // routes-manifest regexes capture positionally; names come from the source.
  names: [...r.source.matchAll(/:([A-Za-z_]\w*)/g)].map((m) => m[1]),
  has: r.has.map((c) => ({ ...c, re: c.value === undefined ? null : new RegExp(`^${c.value}$`) })),
  missing: r.missing.map((c) => ({ ...c, re: c.value === undefined ? null : new RegExp(`^${c.value}$`) })),
}));

// Redirects get five minutes at the edge, as on Vercel: a wrong redirect
// should be a five-minute problem.
function redirect(to: string, status: number): Response {
  return new Response(null, {
    status,
    headers: { Location: to, "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=3600" },
  });
}

function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...extra },
  });
}

// ── next.config redirects ───────────────────────────────────────────────
// Same semantics as Next: path regex with named groups, query conditions
// whose value is an anchored regex (named groups become params), destination
// params substituted, and the request's query string carried through.
function configRedirect(url: URL): Response | null {
  for (const r of configRules) {
    const m = r.re.exec(url.pathname);
    if (!m) continue;
    const params: Record<string, string> = {};
    r.names.forEach((n, i) => { params[n] = m[i + 1] ?? ""; });
    let ok = true;
    for (const c of r.has) {
      const v = url.searchParams.get(c.key);
      if (v === null) { ok = false; break; }
      if (c.re) {
        const cm = c.re.exec(v);
        if (!cm) { ok = false; break; }
        Object.assign(params, cm.groups ?? {});
      }
    }
    if (!ok) continue;
    for (const c of r.missing) {
      const v = url.searchParams.get(c.key);
      if (v !== null && (!c.re || c.re.test(v))) { ok = false; break; }
    }
    if (!ok) continue;

    let dest = r.destination.replace(/:([A-Za-z_]\w*)[*+?]?/g, (_, k) => params[k] ?? "");
    if (dest.length > 1 && dest.endsWith("/")) dest = dest.slice(0, -1); // "/en/:path*" with no path
    const to = new URL(dest, url.origin);
    for (const [k, v] of url.searchParams) if (!to.searchParams.has(k)) to.searchParams.append(k, v);
    return redirect(to.toString(), r.status);
  }
  return null;
}

// ── hospital-slug rescue (was middleware.ts) ────────────────────────────
function hospitalRescue(url: URL): Response | null {
  const path = url.pathname; // still percent-encoded here
  const parts = path.split("/");
  if (parts[2] !== "hospital") return null;
  const rawLocale = parts[1];
  const raw = parts.slice(3).join("/");
  if (!raw) return null;
  const locale = (LOCALES as readonly string[]).includes(rawLocale) ? rawLocale : "en";

  const renamed = RENAMED_HOSPITALS[raw];
  if (renamed) return redirect(new URL(`/${locale}/hospital/${renamed}`, url.origin).toString(), 308);
  const movedTo = MOVED_TO_GUIDE[raw];
  if (movedTo) return redirect(new URL(`/${locale}${movedTo}`, url.origin).toString(), 308);

  if (!path.includes("%")) return null;
  const candidates = [raw];
  for (let i = 0; i < 2; i++) {
    try {
      const next = decodeURIComponent(candidates[candidates.length - 1]);
      if (next === candidates[candidates.length - 1]) break;
      candidates.push(next);
    } catch {
      break;
    }
  }
  for (const c of candidates) {
    const moved = SLUG_REDIRECTS[c];
    if (moved) return redirect(new URL(`/${locale}/hospital/${moved}`, url.origin).toString(), 308);
  }
  return redirect(new URL(`/${locale}/hospital`, url.origin).toString(), 308);
}

// ── dropped checkup combos → hospital page ──────────────────────────────
// Older builds pre-rendered /:locale/checkup/:type/:hospital for every
// category × hospital pair, including ones with no package. The current build
// only makes real combos, so Search Console holds ~1,300 of those as 404s.
// When the hospital itself still has a page, send the visitor (and Google)
// there with a 301; otherwise fall through to the 404. Approved 2026-12-08.
async function checkupRescue(url: URL, env: Env): Promise<Response | null> {
  const parts = url.pathname.replace(/\/+$/, "").split("/");
  if (parts.length !== 5 || parts[2] !== "checkup") return null;
  const locale = parts[1];
  if (!(LOCALES as readonly string[]).includes(locale)) return null;
  let slug = parts[4];
  if (!slug) return null;
  slug = RENAMED_HOSPITALS[slug] ?? slug;
  const target = new URL(`/${locale}/hospital/${slug}`, url.origin);
  const head = await env.ASSETS.fetch(new Request(target.toString(), { method: "HEAD" }));
  if (head.status !== 200) return null;
  return redirect(target.toString(), 301);
}

// ── /api/contact ────────────────────────────────────────────────────────
const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function contact(req: Request, env: Env): Promise<Response> {
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
    return json({ ok: false, error: "Contact not configured" }, 500);
  }
  let body: { type?: string; name?: string; email?: string; message?: string; url?: string };
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: "Invalid body" }, 400);
  }
  const str = (v: unknown, d: string) => (typeof v === "string" ? v : d);
  const type = str(body.type, "general");
  const name = str(body.name, "Anonymous");
  const email = str(body.email, "");
  const message = str(body.message, "");
  const url = str(body.url, "");
  if (!message.trim()) return json({ ok: false, error: "Message required" }, 400);

  const typeLabel: Record<string, string> = {
    enquiry: "📋 Patient Enquiry",
    advertising: "📢 Advertising / Listing",
    correction: "🔧 Data Correction",
    general: "💬 General Contact",
  };
  const text = [
    `${typeLabel[type] ?? "💬 Message"} — BangkokCheckup`,
    ``,
    `Name: ${escapeHtml(name)}`,
    email ? `Email: ${escapeHtml(email)}` : null,
    url ? `Page: ${escapeHtml(url)}` : null,
    ``,
    `Message:`,
    escapeHtml(message.trim().slice(0, 1000)),
  ].filter((l) => l !== null).join("\n");

  const tg = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, parse_mode: "HTML" }),
  });
  if (!tg.ok) {
    console.error("Telegram error:", await tg.text());
    return json({ ok: false, error: "Failed to send" }, 500);
  }
  return json({ ok: true });
}

// ── /api/packages ───────────────────────────────────────────────────────
async function packages(url: URL): Promise<Response> {
  const ids = url.searchParams.get("ids") ?? "";
  const parsed = new Set(ids.split(",").map(Number).filter((n) => Number.isFinite(n) && n > 0).slice(0, 100));
  if (!parsed.size) return json([]);
  const rows = (await getAllPackages("price")).filter((r) => parsed.has(r.package_id));
  return json(rows, 200, { "Cache-Control": "private, max-age=300" });
}

// ── /api/prices ─────────────────────────────────────────────────────────
async function prices(url: URL): Promise<Response> {
  const category = url.searchParams.get("category") ?? "";
  const city = url.searchParams.get("city") ?? "";
  const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "50", 10) || 50, 200);
  let rows = await getAllPackages("price");
  if (category) rows = rows.filter((r) => r.category === category);
  if (city) rows = rows.filter((r) => r.city === city);
  const out = rows.slice(0, limit).map((r) => ({
    hospital: r.hospital_name, slug: r.hospital_slug, city: r.city, jci: r.jci, rating: r.rating,
    package_id: r.package_id, package_name: r.package_name, category: r.category, price: r.price,
    currency: r.currency, has_blood: r.has_blood, has_xray: r.has_xray, has_ultrasound: r.has_ultrasound,
    has_ct: r.has_ct, has_mri: r.has_mri, has_ecg: r.has_ecg, has_cancer_marker: r.has_cancer_marker,
    has_doctor_consult: r.has_doctor_consult, has_interpreter: r.has_interpreter,
    results_days: r.results_days, source_url: r.source_url,
  }));
  return json(
    {
      source: "bangkoktopclinic.com",
      note: "Prices scraped from hospital websites. Verify with hospital before booking.",
      last_updated: DATA_GENERATED_AT,
      count: out.length,
      packages: out,
    },
    200,
    { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400", "Access-Control-Allow-Origin": "*" },
  );
}

// ── /api/search ─────────────────────────────────────────────────────────
async function search(url: URL): Promise<Response> {
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  if (q.length < 2) return json({ hospitals: [], packages: [] });
  const needle = q.toLowerCase();
  const has = (v: string | null) => !!v && v.toLowerCase().includes(needle);
  const hospitals = (await getHospitals())
    .filter((h) => has(h.name) || has(h.city) || has(h.area))
    .sort((a, b) => b.jci - a.jci || b.package_count - a.package_count)
    .slice(0, 6)
    .map((h) => ({ slug: h.slug, name: h.name, city: h.city, jci: h.jci, min_price: h.min_price, pkg_count: h.package_count }));
  const pkgs = (await getAllPackages("price"))
    .filter((p) => p.price !== null && has(p.package_name))
    .sort((a, b) => b.jci - a.jci)
    .slice(0, 6)
    .map((p) => ({
      package_id: p.package_id, package_name: p.package_name, category: p.category, price: p.price,
      hospital_slug: p.hospital_slug, hospital_name: p.hospital_name, jci: p.jci,
    }));
  return json({ hospitals, packages: pkgs }, 200, { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" });
}

// ── /api/hospital ───────────────────────────────────────────────────────
async function hospital(url: URL): Promise<Response> {
  const slug = (url.searchParams.get("slug") ?? "").slice(0, 200);
  const h = slug ? await getHospital(slug) : null;
  if (!h) return json({ error: "Not found" }, 404);
  return json(h, 200, { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" });
}

// ── /api/track ──────────────────────────────────────────────────────────
function track(url: URL): Response {
  const pkgId = url.searchParams.get("pkg") ?? "";
  const dest = url.searchParams.get("url") ?? "";
  const noStore = { "Cache-Control": "no-store, must-revalidate" };
  if (!dest) return json({ error: "Missing url" }, 400, noStore);
  let parsed: URL;
  try {
    parsed = new URL(dest);
    if (parsed.protocol !== "https:") throw new Error("non-https");
  } catch {
    return json({ error: "Invalid url" }, 400, noStore);
  }
  parsed.searchParams.set("utm_source", url.searchParams.get("src") ?? "bangkoktopclinic");
  parsed.searchParams.set("utm_medium", "referral");
  parsed.searchParams.set("utm_campaign", "healthcheck");
  if (pkgId) parsed.searchParams.set("utm_content", `pkg_${pkgId}`);
  return new Response(null, { status: 302, headers: { Location: parsed.href, ...noStore } });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const p = url.pathname;

    if (p.startsWith("/api/")) {
      const get = req.method === "GET" || req.method === "HEAD";
      if (p === "/api/contact") return contact(req, env);
      if (p === "/api/packages" && get) return packages(url);
      if (p === "/api/prices" && get) return prices(url);
      if (p === "/api/search" && get) return search(url);
      if (p === "/api/track" && get) return track(url);
      if (p === "/api/hospital" && get) return hospital(url);
    }

    const cfg = configRedirect(url);
    if (cfg) return cfg;

    const key = p.length > 1 && p.endsWith("/") ? p.slice(0, -1) : p;
    const r = prerendered[key];
    if (r) return redirect(new URL(r[0] + url.search, url.origin).toString(), r[1]);

    const rescued = hospitalRescue(url);
    if (rescued) return rescued;

    // A real page (only reached here for run_worker_first paths), else the
    // 404 page. not_found_handling is left unset in wrangler.jsonc because
    // with "404-page" the assets layer answers misses itself and this Worker
    // never runs — every API route and redirect silently became a 404.
    const asset = await env.ASSETS.fetch(req);
    if (asset.status !== 404) return asset;

    const checkup = await checkupRescue(url, env);
    if (checkup) return checkup;
    const page = await env.ASSETS.fetch(new URL("/404.html", url.origin).toString());
    return new Response(req.method === "HEAD" ? null : page.body, {
      status: 404,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=300" },
    });
  },
};
