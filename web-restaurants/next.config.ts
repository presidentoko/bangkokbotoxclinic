import type { NextConfig } from "next";

const config: NextConfig = {
  trailingSlash: false,
  // Cloudflare 가 HTML 을 오래 들고 있어야 오리진(ISR Read) 호출이 줄어든다.
  // 프리렌더 페이지의 Cache-Control 은 Vercel 이 관리해 못 바꾸므로 CDN-Cache-Control 로 흘려보낸다.
  async headers() {
    return [
      {
        source: "/((?!api|_next).*)",
        headers: [
          { key: "CDN-Cache-Control", value: "public, s-maxage=86400, stale-while-revalidate=604800" },
        ],
      },
    ];
  },
  experimental: {
    largePageDataBytes: 4 * 1024 * 1024,
    // 빌드 워커를 명시적으로 묶는다. 이 사이트는 식당 3,184곳 × (en/th/ko 상세
    // + OG 이미지) 로 프리렌더 대상이 14,000장 가까이 되고, 기본값으로 두면
    // Vercel 빌드가 SIGABRT 로 죽는다. memoryBasedWorkersCount 는 워커를 4개
    // 밑으로 내려주지 않으므로 cpus 로 직접 고정해야 한다.
    cpus: 2,
    staticGenerationMaxConcurrency: 4,
  },
};

export default config;
