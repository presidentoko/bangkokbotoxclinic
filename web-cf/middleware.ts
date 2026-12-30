import { NextResponse, type NextRequest } from "next/server";
import retiredSlugs from "@/data/legacy_old_slugs.json";

/**
 * Catch the doctor URL shape this site stopped generating on 2026-07-31.
 *
 * `/doctor/[slug]` pre-renders a fixed list of params and sets
 * dynamicParams=false, so Next answers an unknown slug with a 404 before the
 * page's own code runs. That is deliberate — it is what stops a crawler
 * inventing slugs and burning the ISR write quota — but it also means the one
 * place that could look a stale URL up never gets the request.
 *
 * Shape alone separates the two: a current doctor slug ends in `-at-` plus the
 * last twelve hex characters of the clinic's Google place id, while the old one
 * ends in the clinic's *name*. Everything of the old shape is handed to
 * /legacy-doctor, which has the data to decide; everything else falls through
 * untouched, so the site's 1,700 live doctor URLs stay fully static.
 *
 * The file is `middleware.ts`, which Next 16 marks deprecated in favour of
 * `proxy.ts`, on purpose: a proxy always runs on the Node runtime, and
 * OpenNext's Cloudflare adapter refuses to build one ("Node.js middleware is
 * not currently supported"). Edge middleware is what the dental deploy can run,
 * and this needs nothing from Node — two string tests and a rewrite.
 *
 * This runs instead of per-clinic redirect rules. Naming the clinic literally
 * in a rewrite — the only way a pattern can tell the doctor's name from the
 * clinic's, since both contain hyphens — would take 1,868 rules, in a route
 * table that has already hit Vercel's 2,048 cap once.
 */

const CURRENT_SHAPE = /-at-[0-9a-f]{12}$/i;

// Place-id clinic URLs (the shape until 2026-09-30) under /ko/clinic 404:
// the KO route prerenders slugs only. app/legacy-clinic redirects them.
const CLINIC_PATH = /^\/(ko)\/clinic\/(0x[0-9a-f]+_0x[0-9a-f]+)\/?$/i;

// Retired clinic slugs (district correction, renamed pin) — same redirector.
const SLUG_PATH = /^\/(?:(th|ko)\/)?clinic\/([^/]+)\/?$/;
const RETIRED = new Set<string>(retiredSlugs as string[]);

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!pathname.startsWith("/doctor/")) {
    const s = SLUG_PATH.exec(pathname);
    const m = CLINIC_PATH.exec(pathname) ?? (s && RETIRED.has(s[2]) ? s : null);
    if (!m) return NextResponse.next();
    const url = request.nextUrl.clone();
    url.pathname = `/legacy-clinic/${m[1] ?? "en"}/${m[2]}`;
    return NextResponse.rewrite(url);
  }

  const rest = pathname.slice("/doctor/".length).replace(/\/+$/, "");

  if (!rest || rest.includes("/") || !rest.includes("-at-") || CURRENT_SHAPE.test(rest)) {
    return NextResponse.next();
  }

  // The slug stays a path segment: a rewrite's query string does not reach the
  // handler, and `rest` is already percent-encoded as the browser sent it, so
  // Thai clinic names survive untouched.
  const url = request.nextUrl.clone();
  url.pathname = `/legacy-doctor/${rest}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Nothing outside /doctor/* is touched — this must not become a per-request
  // cost on the clinic pages, which are where the traffic is.
  // 2026-12-04: + clinic pages — one regex, so current
  // slugs fall straight through.
  matcher: ["/doctor/:path*", "/clinic/:path*", "/th/clinic/:path*", "/ko/clinic/:path*"],
};
