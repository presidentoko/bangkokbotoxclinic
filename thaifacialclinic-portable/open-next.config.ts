import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// 2026-11-13 Vercel(chillanel22 팀 DEPLOYMENT_DISABLED) → Cloudflare Workers 이전.
// 덴탈(web-cf/open-next.config.ts)과 같은 구성: R2 가 계정에 활성화돼 있지 않아
// 프리렌더 결과를 정적 자산 캐시(읽기 전용)로 내보낸다. 빌드 뒤
// `opennextjs-cloudflare populateCache local` 을 꼭 돌려야 페이지가 생긴다.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
});
