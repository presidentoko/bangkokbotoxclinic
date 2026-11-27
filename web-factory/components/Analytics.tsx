// Cloudflare Web Analytics — 사이트에 분석 도구가 하나도 없어서 넣는다.
//
// 광고를 파는 사이트인데 "월 방문자 몇 명입니까" 에 답할 방법이 없었다.
// ViewTracker 는 localStorage 기반 "최근 본 목록" 이라 소유자가 볼 수 없고,
// /for-suppliers 의 "클릭률 3-5배" 같은 문구는 측정 수단 자체가 없었다.
//
// Cloudflare 를 고른 이유: 쿠키를 쓰지 않아 동의 배너가 필요 없고(개인정보
// 처리방침만 있으면 된다), 정적 export 와 Pages 호스팅에 스크립트 한 줄로 붙고,
// 무료다. GA4 는 쿠키 동의 배너가 필요해서 전환율을 깎는다.
//
// 토큰 발급: Cloudflare 대시보드 → Web Analytics → 사이트 추가 → 토큰 복사 →
// Pages 프로젝트 환경변수에 NEXT_PUBLIC_CF_BEACON_TOKEN 으로 넣는다.
// 토큰이 없으면 이 컴포넌트는 아무것도 렌더하지 않는다.

const TOKEN = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN || "";

export function Analytics() {
  if (!TOKEN) return null;
  return (
    <script
      defer
      src="https://static.cloudflareinsights.com/beacon.min.js"
      data-cf-beacon={JSON.stringify({ token: TOKEN })}
    />
  );
}

// AdSense 로더. client ID 가 없으면 렌더되지 않는다.
// 2026-11-27: 레이아웃 전역에서 빼고 AdSlot 안에서만 그린다. 그래서 AdSlot 을 둔
// 페이지에만 광고(자동 광고 포함)가 뜬다. 정보가 적은 공급사 페이지(supplierTier D–F)는
// AdSlot 을 그리지 않으므로 스크립트도 없다. React 19 가 같은 src 의 async 스크립트를
// <head> 로 올리고 한 번만 넣는다.
const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT || "";

export function AdSenseLoader() {
  if (!ADSENSE_CLIENT) return null;
  return (
    <script
      async
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
      crossOrigin="anonymous"
    />
  );
}
