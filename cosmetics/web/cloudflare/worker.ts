// bangkokfillers.com on Cloudflare Workers (static assets).
//
// Prerendered files in .cf-dist are served without running this script. It runs
// only when no file matches: legacy product/brand URLs (middleware.ts), config
// redirects, the two forms, and 404s.

import { middleware } from "../middleware";
import { VALID_SKINS, VALID_BUDGETS, CONCERNS } from "../lib/quiz-config";
import REDIRECTS from "./redirects.json";

interface Env {
  ASSETS: { fetch(input: Request | string, init?: RequestInit): Promise<Response> };
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
}

// permanentRedirect() pages written by Next, collected by scripts/cf-export.mjs.
const redirects = REDIRECTS as unknown as Record<string, [string, number]>;

// The paths middleware.ts's `config.matcher` covers.
const LEGACY = /^\/(th|en)\/(product|dupe|brand|compare)\/[^/]+(\/opengraph-image)?$|^\/(th|en)\/[^/]+\/[^/]+$|^\/(privacy-policy|author)/;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

// Leads and OEM requests have no database here. They are forwarded to Telegram,
// and refused (not silently dropped) while Telegram is not configured.
async function form(req: Request, env: Env, label: string): Promise<Response> {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const raw = (await req.text()).slice(0, 3000);
  try {
    JSON.parse(raw);
  } catch {
    return json({ error: "invalid body" }, 400);
  }
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return json({ error: "not configured" }, 503);
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: `${label}\n${raw}`, disable_web_page_preview: true }),
  });
  return res.ok ? json({ ok: true }) : json({ error: "send failed" }, 502);
}

function quizRedirect(url: URL, locale: string): Response {
  const pick = (v: string | null, ok: readonly string[], d: string) => (v && ok.includes(v) ? v : d);
  const q = url.searchParams;
  const skin = pick(q.get("skin"), VALID_SKINS, "combo");
  const concern = pick(q.get("concern"), CONCERNS, "acne");
  const budget = pick(q.get("budget"), VALID_BUDGETS, "mid");
  return Response.redirect(`${url.origin}/${locale}/quiz/result/${skin}/${concern}/${budget}`, 307);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const p = url.pathname;

    if (p === "/api/leads") return form(req, env, "BangkokFillers quiz lead");
    if (p === "/api/oem-request") return form(req, env, "BangkokFillers OEM request");
    if (p === "/api/ad-event") return new Response(null, { status: 204 });

    // next.config.ts redirects(): removed locales.
    const old = /^\/(ja|ko|ar)(\/.*)?$/.exec(p);
    if (old) {
      const to = old[1] === "ja" ? "th" : "en";
      return Response.redirect(`${url.origin}/${to}${old[2] ?? ""}${url.search}`, 308);
    }

    const quiz = /^\/(th|en)\/quiz\/result$/.exec(p);
    if (quiz) return quizRedirect(url, quiz[1]);

    const key = p.length > 1 && p.endsWith("/") ? p.slice(0, -1) : p;
    const r = redirects[key];
    if (r) return Response.redirect(new URL(r[0] + url.search, url.origin).toString(), r[1]);

    if (LEGACY.test(p)) {
      const nextUrl = Object.assign(new URL(req.url), { clone: () => new URL(req.url) });
      const res = middleware({ nextUrl } as never) as Response;
      if (!res.headers.has("x-middleware-next")) return res;
    }

    // Not `not_found_handling`: with it, misses can skip this script entirely.
    const page = await env.ASSETS.fetch(new Request(new URL("/404.html", url.origin)));
    return new Response(page.body, {
      status: 404,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=300" },
    });
  },
};
