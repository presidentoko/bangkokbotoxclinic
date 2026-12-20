import fs from "fs";
import path from "path";

const SUPPORTED_LANGS = ["en", "ko", "th", "zh", "ar"];

// data/slug_history.json 을 읽어 옛 슬러그 → 새 슬러그(살아있으면) 또는
// 도시 페이지(문 닫았으면) 301. scripts/build-data.mjs 가 매 빌드마다
// append-only로 채워둔 기록을 여기서 소비. 2026-07-31 감사 전에는 이 파일에
// 아무도 접근하지 않아 클리닉이 개명되거나 사라질 때마다 구글이 색인해둔
// 옛 URL이 조용히 404로 죽었음(예: "warodom clinic reviews" 검색 노출 159,
// 실제 클릭 시 전부 404).
async function staleSlugRedirects() {
  const historyPath = path.join(process.cwd(), "data", "slug_history.json");
  const clinicsPath = path.join(process.cwd(), "public", "data", "clinics.json");
  if (!fs.existsSync(historyPath) || !fs.existsSync(clinicsPath)) return [];

  let history, clinicsData;
  try {
    history = JSON.parse(fs.readFileSync(historyPath, "utf-8"));
    clinicsData = JSON.parse(fs.readFileSync(clinicsPath, "utf-8"));
  } catch {
    return [];
  }

  const currentSlugById = new Map((clinicsData.clinics || []).map((c) => [c.id, c.slug]));
  const citySlug = (city) => (city || "").toLowerCase().trim().replace(/\s+/g, "-");

  const redirects = [];
  for (const [id, entry] of Object.entries(history)) {
    const currentSlug = currentSlugById.get(id);
    for (const oldSlug of entry.slugs) {
      if (oldSlug === currentSlug) continue;
      const destPath =
        entry.active && currentSlug
          ? `/clinic/${currentSlug}/`
          : `/city/${citySlug(entry.city)}/`;
      for (const lang of SUPPORTED_LANGS) {
        redirects.push({
          source: `/${lang}/clinic/${oldSlug}`,
          destination: `/${lang}${destPath}`,
          permanent: true,
        });
      }
    }
  }
  return redirects;
}

// 2026-12-04: GSC 404 표본 1,000개 중 637개가 /{lang}/clinic/ 이었고, 라이브 확인한
// 표본 대부분은 슬러그 끝 6자리 꼬리만 바뀐 옛 주소였다(slug_history 이전 세대라 기록에 없음).
//   /ar/clinic/hairscension-c8hmhq  → 지금 hairscension-7f3cca
//   /en/clinic/dr-danai-bangkok-hair-transplant-gm1jbc → …-1b875b
//   /en/clinic/noble-hair-clinic-yca-aq → noble-hair-clinic-8e9d06
// 이름 부분(base)이 전체 데이터에서 하나뿐인 살아있는 클리닉만 base-{다른 꼬리} → 현재 주소로 301.
// 같은 base 가 둘 이상이면(체인 지점 등) 어느 쪽인지 모르므로 만들지 않는다.
// "살아있음" 판정은 lib/data.ts loadClinics() 의 필터와 같아야 한다(거기 바꾸면 여기도).
const BLOCKED_CATEGORIES = new Set(["wig shop", "health and beauty shop", "barber shop", "hair salon", "beauty supply store"]);
const BLOCKED_NAME_PATTERNS = [/barber/i, /wig\s/i, /hair\s+system/i];
function isLiveClinic(c) {
  if (BLOCKED_CATEGORIES.has((c.category ?? "").toLowerCase())) return false;
  if (BLOCKED_NAME_PATTERNS.some((p) => p.test(c.name ?? ""))) return false;
  const m = /!3d(-?[\d.]+)!4d(-?[\d.]+)/.exec(c.google_maps_url ?? "");
  if (m) {
    const lat = Number(m[1]), lng = Number(m[2]);
    return lat > 5.5 && lat < 20.6 && lng > 97.3 && lng < 105.7;
  }
  return (c.phone ?? "").replace(/\s/g, "").startsWith("+66");
}

function changedTailRedirects() {
  const clinicsPath = path.join(process.cwd(), "public", "data", "clinics.json");
  if (!fs.existsSync(clinicsPath)) return [];
  let all;
  try {
    all = JSON.parse(fs.readFileSync(clinicsPath, "utf-8")).clinics || [];
  } catch {
    return [];
  }
  const TAIL = /^(.+)-([a-z0-9]{6})$/;
  const baseCount = new Map();
  for (const c of all) {
    const m = TAIL.exec(c.slug || "");
    if (m) baseCount.set(m[1], (baseCount.get(m[1]) || 0) + 1);
  }
  const live = all.filter(isLiveClinic);
  const liveSlugs = live.map((c) => c.slug);
  const out = [];
  for (const c of live) {
    const m = TAIL.exec(c.slug || "");
    // 비ASCII base(태국어 이름)는 인코딩된 경로와 패턴 비교가 불확실해서 뺀다.
    if (!m || baseCount.get(m[1]) !== 1 || !/^[a-z0-9-]+$/.test(m[1])) continue;
    const [, base, tail] = m;
    // 이 규칙이 다른 살아있는 클리닉 주소를 가로채면 버린다.
    const re = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-(?!${tail})[a-z0-9-]{6,7}$`);
    if (liveSlugs.some((s) => s !== c.slug && re.test(s))) continue;
    out.push({
      source: `/:lang(en|ko|th|zh|ar)/clinic/${base}-:tail((?!${tail})[a-z0-9-]{6,7})`,
      destination: `/:lang/clinic/${c.slug}/`,
      permanent: true,
    });
  }
  return out;
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    // 2026-11-16: Cloudflare Worker 는 apex·www 둘 다 같은 Worker 로 서빙한다.
    // Vercel 시절엔 도메인 설정이 apex → www 를 해줬지만 이제는 아무도 안 해서
    // thaifacialclinic.com 이 200 으로 중복 서빙됐다(canonical 은 www).
    // OpenNext 는 has host 값을 앵커 없는 정규식으로 검사하므로 ^…$ 로 앵커(안 하면 www 에도 걸려 루프).
    // "/" 는 :path* 가 비어 치환이 안 되므로 규칙을 둘로 나눈다. 쿼리스트링은 Next 가 유지한다.
    const apexHost = [{ type: "host", value: "^thaifacialclinic\\.com$" }];
    const apexRoot = { source: "/", has: apexHost, destination: "https://www.thaifacialclinic.com/", permanent: true };
    const apexPath = { source: "/:path+", has: apexHost, destination: "https://www.thaifacialclinic.com/:path+", permanent: true };
    return [apexRoot, apexPath, ...(await staleSlugRedirects()), ...changedTailRedirects()];
  },
  images: {
    remotePatterns: [
      // Google Maps / Places photos
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "lh4.googleusercontent.com" },
      { protocol: "https", hostname: "lh5.googleusercontent.com" },
      { protocol: "https", hostname: "lh6.googleusercontent.com" },
      { protocol: "https", hostname: "maps.googleapis.com" },
      // Bookimed CDN
      { protocol: "https", hostname: "cdn.bookimed.com" },
      { protocol: "https", hostname: "bookimed.com" },
      // Allow any subdomain of googleusercontent as fallback
      { protocol: "https", hostname: "**.googleusercontent.com" },
    ],
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },
  trailingSlash: true,
  typedRoutes: false,
  async headers() {
    return [
      {
        // Cloudflare Worker 캐시(wrangler.jsonc "cache")가 인증·폼 응답을 물지 않게.
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        // Long-lived cache for all static assets in /public
        source: "/:path*\\.(ico|svg|png|jpg|jpeg|webp|avif|woff|woff2|ttf|otf|gif|mp4|webm)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },
};

export default nextConfig;
