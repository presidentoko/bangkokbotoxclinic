import type { NextConfig } from "next";

const config: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "**.googleusercontent.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
  compress: true,
  poweredByHeader: false,
  // Each static-generation worker parses the full data/*.json (44MB+ and
  // growing with Bangkok collection) independently. Unbounded worker count
  // (Vercel's memoryBasedWorkersCount doesn't drop below 4) has already
  // crashed one build via OOM at 15,549 pages; capping concurrency trades a
  // slower local build (~12s -> ~25s) for headroom as the page count grows.
  experimental: {
    cpus: 4,
    staticGenerationMaxConcurrency: 4,
  },
  // places-index.json / search-index.json used to ship `max-age=0,
  // must-revalidate` (Next's static-file default), forcing a full
  // conditional request -- and after a 304, a fresh TLS+edge round trip --
  // on every single homepage/search/favorites/compare visit even though the
  // content only changes once per deploy. A short max-age lets the browser
  // skip the network entirely for repeat views within the window instead of
  // re-validating every time; still short enough that a stale build doesn't
  // linger long client-side.
  // 2026-11-22 감사: Cloudflare Worker 가 apex·www 를 둘 다 서빙해 chillanel.com/en 이 200 으로
  // 중복 서빙됐다(canonical 은 www). Vercel 시절의 도메인 리다이렉트를 앱에서 대신한다
  // (thaifacialclinic-portable/next.config.mjs 와 같은 방식).
  async redirects() {
    // OpenNext 는 has.value 를 앵커 없이 new RegExp(value).test(host) 로 검사한다 →
    // "chillanel.com" 이 www.chillanel.com 에도 맞아 www 가 자기 자신으로 308 루프(2026-11-22 롤백).
    // 또 "/" 는 :path* 파라미터가 비어 destination 이 치환되지 않고 리터럴 ":path*" 로 나간다 → 루트 규칙 분리.
    const apex = [{ type: "host" as const, value: "^chillanel\\.com$" }];
    return [
      { source: "/", has: apex, destination: "https://www.chillanel.com/", permanent: true },
      { source: "/:path+", has: apex, destination: "https://www.chillanel.com/:path+", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        // Cloudflare Worker 캐시(wrangler.jsonc "cache")가 폼 응답을 물지 않게.
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        source: "/:file(places-index|search-index)\\.json",
        headers: [{ key: "Cache-Control", value: "public, max-age=300, must-revalidate" }],
      },
    ];
  },
};

export default config;
