// thailandgolfguide.com on Cloudflare Workers (free plan), since 2026-12-01.
//
// Why it left Vercel: two Hobby teams were soft-blocked for Fast Origin
// Transfer within a month (xiaomi 11-05, chillanel 11-11, unpause 12-11) and
// the site sat at 402 DEPLOYMENT_DISABLED for three weeks.
//
// Every page is a prerendered file in .cf-dist (scripts/cf-export.mjs), and
// Cloudflare serves those without running this script at all. This Worker
// runs only when no file matches: the contact form, redirects, and 404s.

import REDIRECTS from "./redirects.json";

interface Env {
  ASSETS: { fetch(input: Request | string, init?: RequestInit): Promise<Response> };
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
}

// permanentRedirect() stubs from the crawl gate (/d/*, /c/*/*), written by cf-export.
const redirects = REDIRECTS as unknown as Record<string, [string, number]>;

// next.config.ts redirects() that are not host rules.
const CONFIG_REDIRECTS: Record<string, string> = {
  "/tee-times": "/price-compare",
  // 2026-12-01: /conditions showed drainage status for 601 courses with no
  // review evidence behind 599 of them, plus a "7-day rainfall" that was a
  // forecast (0 mm once the API key was gone). The rainy-season guide covers
  // what the page was for.
  "/conditions": "/guide/best-time-thailand-golf",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store, must-revalidate" },
  });
}

const REASON_LABELS: Record<string, string> = {
  partnership: "🤝 Golf club partnership",
  correction: "✏️ Data correction",
  press: "📰 Press / media",
  claim: "🏌️ Claim listing",
  general: "❓ General",
};

// Port of app/api/contact/route.ts.
async function contact(req: Request, env: Env): Promise<Response> {
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);
  let body: { name?: string; email?: string; reason?: string; message?: string; context?: string };
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: "Invalid request body" }, 400);
  }
  const name = (body.name ?? "").trim().slice(0, 200);
  const email = (body.email ?? "").trim().slice(0, 200);
  const reason = (body.reason ?? "general").trim();
  const message = (body.message ?? "").trim().slice(0, 4000);
  const context = (body.context ?? "").trim().slice(0, 300);
  if (!email || !message) return json({ ok: false, error: "Email and message are required" }, 400);

  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
    console.error("contact form: TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not configured");
    return json({ ok: false, error: "Contact form is not configured yet" }, 503);
  }
  const label = REASON_LABELS[reason] ?? REASON_LABELS.general;
  const text = [
    `${label} — Thailand Golf Guide`,
    `From: ${name || "(no name)"} <${email}>`,
    context ? `Context: ${context}` : null,
    "",
    message,
  ].filter((l) => l !== null).join("\n");

  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text }),
  });
  if (!res.ok) {
    console.error("contact form: Telegram send failed", await res.text());
    return json({ ok: false, error: "Failed to send message" }, 502);
  }
  return json({ ok: true });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const p = url.pathname;

    if (p === "/api/contact") return contact(req, env);

    const key = p.length > 1 && p.endsWith("/") ? p.slice(0, -1) : p;
    const cfg = CONFIG_REDIRECTS[key];
    if (cfg) return Response.redirect(new URL(cfg + url.search, url.origin).toString(), 308);
    const r = redirects[key];
    if (r) return Response.redirect(new URL(r[0] + url.search, url.origin).toString(), r[1]);

    // No file, no redirect: a real 404 with the site's own page. Not
    // `not_found_handling` — with that set, misses can skip this script and
    // the contact form and redirects above would 404 (bangkoktopclinic, 11-27).
    const page = await env.ASSETS.fetch(new Request(new URL("/404.html", url.origin)));
    return new Response(page.body, {
      status: 404,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=300" },
    });
  },
};
