import type { NextConfig } from "next";

// Cloudflare sits in front of Vercel for this domain. Prerendered pages leave
// Vercel with `Cache-Control: public, max-age=0, must-revalidate` — a header
// Vercel manages for ISR routes and that the app cannot override — which tells
// Cloudflare to revalidate against the origin on essentially every request.
// The pages are byte-identical between deploys, so that revalidation traffic is
// pure waste: it is what put Fast Origin Transfer at 8.39/10GB.
//
// `CDN-Cache-Control` is the header for *downstream* CDNs (Vercel forwards it
// rather than consuming it, unlike Vercel-CDN-Cache-Control), so it gives
// Cloudflare a real TTL while leaving the browser header and Vercel's own ISR
// behaviour untouched.
//
// This was one hour until 2026-09-06, when the usage page read ISR Reads
// 868K/1M. An hour is the wrong unit for this site: every route under [locale]
// is `revalidate = false`, so a page is byte-identical until the next deploy,
// and auto_deploy.py is throttled to one deploy per 72 hours. Revalidating
// hourly asked the origin to re-prove that ~72 times per URL per PoP between
// deploys. A day cuts that by 24x and is still well inside the deploy interval.
//
// Deliberately not longer: Cloudflare's purge tokens for this zone both return
// 401 (2026-09-03), so a wrong value at the edge cannot be cleared by hand and
// has to age out. s-maxage + stale-while-revalidate bounds that at two days.
//
// ---------------------------------------------------------------------------
// Cloudflare honours these headers per-route. Measured, not assumed.
//
// 2026-09-06, sampling one URL of each kind at the same PoP (CF-RAY ...-BKK)
// every three minutes for ninety minutes:
//
//   /sitemap.xml     s-maxage=3600    Age climbed to 3490, then EXPIRED at
//                                     age 0; climbed to 3429, then
//                                     REVALIDATED at age 0. Two clean cycles,
//                                     both turning over at 3600.
//   /th/brand/nars   s-maxage=86400   Age ran past 3600 without pausing and
//                                     reached 5703, still HIT.
//
// One capped at its own s-maxage while the other sailed through the same
// number, so the value being obeyed is this file's, per route. A fixed edge
// TTL would have moved them together.
//
// This corrects the block written earlier the same day, which claimed the zone
// ignored these headers in favour of a dashboard TTL of one day. That was
// inferred from the Cache Rule editor showing a filled-in TTL field, and the
// inference was wrong -- the field renders whether or not its option is the
// selected one. The measurement above is what settles it. Concretely: the
// crawl files really do get one hour, not a day, and CDN_CACHE_CRAWL below is
// doing its job.
//
// So the edge is tuned from here, and the dashboard needs no change. Re-check
// the same way if that ever seems in doubt -- /sitemap.xml and a product or
// brand page are the pair that disagree, and Age is the whole signal:
//
//   curl -sSI https://bangkokfillers.com/sitemap.xml | grep -i 'age\|cf-'
//
// Watch one PoP only; CF-RAY's suffix names it, and a different PoP starts its
// own Age at zero. Keep the URL warm while measuring -- at this site's traffic
// Cloudflare will otherwise evict it before the TTL is reached, which reads as
// a reset and means nothing.
//
// The rule does not match /admin or /api/* -- both answer DYNAMIC, verified
// 2026-09-06. Do not widen it; those responses are per-user.
// ---------------------------------------------------------------------------
const CDN_CACHE = "public, s-maxage=86400, stale-while-revalidate=86400";

// Crawl-control files are a handful of URLs, so caching them longer saves
// nothing measurable, while a stale sitemap or robots.txt delays every
// correction made through them. They keep the old one-hour TTL, and the
// measurement above confirms they actually get it.
const CDN_CACHE_CRAWL = "public, s-maxage=3600, stale-while-revalidate=86400";

const nextConfig: NextConfig = {
  trailingSlash: false,
  // 2026-10-20: the build spawned 11 workers for 9,301 pages and drove this
  // machine to 0.47 GB free, where the OS starts reaping processes. Each
  // worker holds its own copy of an 8.6 MB master_db.json, so worker count
  // multiplies the peak directly, and memoryBasedWorkersCount will not go
  // below four. Capping costs build minutes and changes no output.
  experimental: {
    cpus: 2,
    staticGenerationMaxConcurrency: 4,
  },
  images: {
    // Konvy CDN sources
    remotePatterns: [
      { protocol: "https", hostname: "s2.konvy.com" },
      { protocol: "https", hostname: "s1.konvy.com" },
      { protocol: "https", hostname: "cdn.thebeautrium.com" },
    ],
    // Every next/image in this app points at a Konvy URL — there is not one
    // local image in public/ — and Konvy already serves them as 280x280 WebP
    // at 2-5KB. Vercel's optimizer was re-fetching and re-encoding those into
    // 1.7-4.3KB WebP: a rounding error in bytes, for which the site was paying
    // its entire Image Optimization quota (4K/5K transformations) and routing
    // every thumbnail through Vercel's origin. Serving the Konvy URLs directly
    // costs nothing measurable in page weight and takes both the transformation
    // quota and that share of Fast Origin Transfer to zero. Verified 2026-08-19
    // that Konvy serves these to a third-party referer (no hotlink protection).
    //
    // deviceSizes/imageSizes are inert while unoptimized, kept so that flipping
    // this back is a one-line change if Konvy ever starts blocking hotlinks.
    unoptimized: true,
    deviceSizes: [640],
    imageSizes: [72, 200],
    minimumCacheTTL: 2592000,
  },
  async headers() {
    return [
      // The project's *.vercel.app aliases serve the whole site straight from
      // the origin (canonical tags do not stop them being crawled). Keep them
      // out of the index so only bangkokfillers.com can rank.
      {
        source: "/:path*",
        has: [{ type: "host", value: "(?<sub>.+)\\.vercel\\.app" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      // The long edge TTL is for HTML only. A request carrying `RSC: 1` gets
      // the flight payload (text/x-component) at the *same URL*, and Cloudflare
      // keys on the URL and ignores `Vary: RSC` — so caching that response
      // serves it as the page to every later visitor and crawler for a day.
      // Reproduced 2026-09-15: RSC request to /th/brand/curesys?x, then a plain
      // GET to the same URL -> x-component, cf-cache-status HIT.
      //
      // Next 16 does reject RSC requests without a matching `_rsc` param, but
      // only on the render path; Vercel serves prerendered .rsc files straight
      // from its CDN on the header, so that check never runs here. Middleware
      // cannot fix it either — the adapter strips `_rsc` before middleware sees
      // the URL. Marking RSC responses no-store at the edge is what works.
      {
        source: "/",
        missing: [{ type: "header", key: "rsc" }],
        headers: [{ key: "CDN-Cache-Control", value: CDN_CACHE }],
      },
      {
        source: "/:locale(th|en)/:path*",
        missing: [{ type: "header", key: "rsc" }],
        headers: [{ key: "CDN-Cache-Control", value: CDN_CACHE }],
      },
      {
        source: "/",
        has: [{ type: "header", key: "rsc" }],
        headers: [{ key: "CDN-Cache-Control", value: "no-store" }],
      },
      {
        source: "/:locale(th|en)/:path*",
        has: [{ type: "header", key: "rsc" }],
        headers: [{ key: "CDN-Cache-Control", value: "no-store" }],
      },
      { source: "/sitemap.xml", headers: [{ key: "CDN-Cache-Control", value: CDN_CACHE_CRAWL }] },
      { source: "/llms.txt", headers: [{ key: "CDN-Cache-Control", value: CDN_CACHE_CRAWL }] },
      { source: "/robots.txt", headers: [{ key: "CDN-Cache-Control", value: CDN_CACHE_CRAWL }] },
    ];
  },
  async redirects() {
    return [
      // ja locale was removed (commit 67c78f7) but old hreflang alternates
      // are still crawled by Google — send them to the th equivalent
      // instead of leaving a permanent 404.
      { source: "/ja", destination: "/th", permanent: true },
      { source: "/ja/:path*", destination: "/th/:path*", permanent: true },
      // ko/ar content is thin (falls back to English) and already noindexed —
      // redirect at the routing layer so bots/crawlers never reach the app's
      // rendering pipeline for them (cuts ISR reads/writes, Fast Origin
      // Transfer, and image transformations roughly in half).
      //
      // These were 307 from 2026-07-26 to 2026-09-06, "in case full
      // translations get built out later". They were not, and the shape of the
      // site says they will not be soon: page copy is a binary
      // `isTh ? thai : english` in 574 places against 47 dictionary lookups,
      // the dictionary holds 42 UI strings, and product `description` in
      // master_db is a single Thai string with no per-locale field at all. A
      // /ko page is the English page with 37 nav labels swapped.
      //
      // Meanwhile a 307 tells Google the original URL still stands, so the 117
      // /ko and /ar URLs it knows stay in the crawl queue and never hand their
      // accumulated signal to /en — which, as of b178f38, is submitted again.
      // 308 consolidates them. It is also cacheable where 307 is not, which
      // ends the `cf-cache-status: EXPIRED` origin hit these took per request.
      //
      // If real Korean or Arabic content ever gets written, it earns a new URL
      // and a fresh crawl; it does not need these redirects held open for it.
      { source: "/ko", destination: "/en", permanent: true },
      { source: "/ko/:path*", destination: "/en/:path*", permanent: true },
      { source: "/ar", destination: "/en", permanent: true },
      { source: "/ar/:path*", destination: "/en/:path*", permanent: true },
    ];
  },
};

export default nextConfig;
