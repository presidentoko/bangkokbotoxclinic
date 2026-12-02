import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site";

const SITE = getSiteUrl();

// 2026-11-17: AI 봇 정책을 "검색·인용은 전부 허용, 학습 전용 수집만 차단"으로 바꿨다.
// 네 사이트(web·web-cf·thaifacial·chillanel) robots.ts 가 같은 목록을 쓴다 — 하나를
// 고치면 나머지 셋도 같이 고칠 것.
//
// 허용: 답변에 출처로 인용될 수 있는 봇. GPTBot·ClaudeBot 은 학습 수집 봇이지만 ChatGPT·
//   Claude 답변에 인용될 확률 때문에 연다(사용자 결정). 예전 차단 이유였던 Vercel Hobby
//   한도는 Cloudflare 이전으로 사라졌다.
// 차단: 인용·유입 없이 학습 데이터만 가져가는 봇. FacebookBot 은 Meta 의 음성인식 학습용
//   이다 — 링크 미리보기는 facebookexternalhit 라서 막아도 공유 카드는 그대로다.
//   Amazonbot 은 Alexa 학습 위주라 차단 유지.
// Claude-Web·anthropic-ai·Gemini-Google 은 더 이상 쓰이지 않는 이름이라 뺐다.
//
// ⚠️ Cloudflare 대시보드의 "Block AI bots"(Security → Bots)가 켜져 있으면 이 파일과
// 상관없이 GPTBot·ClaudeBot 등이 엣지에서 403 을 받는다. 그 설정은 끄고, 학습 봇
// 차단은 이 파일(+ 필요하면 AI Crawl Control 의 봇별 Block)로만 한다. Cloudflare
// "Manage robots.txt"(관리형 robots 블록)도 꺼서 이 파일이 유일한 기준이 되게 한다.
const AI_ALLOW = [
  "OAI-SearchBot", "ChatGPT-User", "GPTBot",
  "PerplexityBot", "Perplexity-User",
  "ClaudeBot", "Claude-SearchBot", "Claude-User",
  "Google-Extended", "Applebot-Extended", "YouBot",
];
const AI_TRAINING_BLOCK = [
  "CCBot", "Bytespider", "cohere-ai", "cohere-training-data-crawler",
  "meta-externalagent", "FacebookBot", "Amazonbot", "Diffbot",
  "Omgilibot", "Timpibot", "ImagesiftBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        // /api/og is the OG image every clinic and hub page points at, four
        // times over (og:image, twitter:image, JSON-LD). Disallowing /api/
        // blocked 1,922 URLs in Search Console — and, more to the point, stopped
        // Google, LINE and every other preview fetcher from loading the card
        // image for a shared link. It is content; the rest of /api/ is not.
        allow: ["/", "/api/og"],
        // 여기서 막는 건 "콘텐츠가 아닌 것"만이다 (2026-08-08 GSC 경고 대응).
        //
        // 뺀 것과 이유:
        //  - `/_next/`: 이 사이트가 실제로 로드하는 스크립트가 `/_next/static/chunks/*.js`
        //    다(실측). 이걸 막으면 구글이 페이지를 렌더링하지 못해 캐노니컬·색인 판정이
        //    틀어진다. GSC 의 "Duplicate, Google chose different canonical" 과 직결된다.
        //  - `/compare/`, `/report/`: 크롤은 허용하고 페이지 메타의 noindex 로 막는다.
        //    robots.txt 로 막으면 구글이 noindex 를 **읽을 수 없어서** 링크만 보고
        //    URL 을 색인한다 — 그게 "Indexed, though blocked by robots.txt" 다.
        //    실제로 홈에서 `/compare/{a}/{b}` 로 링크가 나가고 있었다(실측).
        //
        // 남긴 것: /api/ 는 콘텐츠가 아니고, /dashboard/·/onboarding/ 은 인증 뒤라
        // 공개 링크가 없다.
        // /api/og is the OG image every clinic and hub page points at, four
        // times over (og:image, twitter:image, JSON-LD). Blocking it blocked
        // 1,922 URLs in Search Console — and, more to the point, stopped Google,
        // LINE and every other preview fetcher from loading the card image for a
        // shared link. It is content; the rest of /api/ is not.
        disallow: ["/api/", "/dashboard/", "/onboarding/"],
      },
      // AI 검색·인용 봇 — `*` 와 같은 규칙을 명시적으로 준다(위 목록 주석 참조).
      {
        userAgent: AI_ALLOW,
        allow: ["/", "/api/og"],
        disallow: ["/api/", "/dashboard/", "/onboarding/"],
      },
      // 학습 전용 수집 봇 차단.
      {
        userAgent: AI_TRAINING_BLOCK,
        disallow: "/",
        allow: [],
      },
      // 2026-08-29: 상업용 SEO/백링크 크롤러 차단.
      //
      // 08-24 에 AI 크롤러 21종을 막았는데 SEO 크롤러는 그대로 열려 있었다.
      // 얘들은 "사이트 전체를 반복해서 훑는 것"이 상품이라 AI 크롤러보다
      // 공격적이다. 실측: 사이트맵 2,368 페이지에 ISR Reads 1.4M/30일 =
      // 페이지당 하루 20회. 같은 기간 사람 클릭은 하루 20회 수준이다.
      // Fast Origin Transfer 18.13GB 도 같은 요청을 바이트로 센 것이다
      // (18.13GB / 1.4M = 12.95KB, 이 사이트 평균 페이지 무게와 일치).
      //
      // 이들을 막아서 잃는 것: 없다. 검색 트래픽을 보내주지 않는다 —
      // 남의 사이트 백링크를 파는 상업 도구다.
      //
      // 일부러 안 막은 것 (진짜 검색엔진이라 트래픽 원천이다):
      //   Googlebot, Bingbot, DuckDuckBot, YandexBot, Sogou, Baiduspider,
      //   그리고 **Yeti (네이버)** — 2026-08-28 에 네 사이트 전부 네이버
      //   소유확인을 붙였다. Yeti 를 막으면 그 작업이 통째로 무의미해진다.
      {
        userAgent: [
          "AhrefsBot", "SemrushBot", "MJ12bot", "DotBot", "rogerbot",
          "DataForSeoBot", "BLEXBot", "Barkrowler", "serpstatbot",
          "SeekportBot", "ZoominfoBot", "MegaIndex.ru", "AwarioBot",
          "AwarioSmartBot", "SEOkicks", "Screaming Frog SEO Spider",
          "LinkpadBot", "SiteAuditBot", "PetalBot",
        ],
        disallow: "/",
        allow: [],
      },
    ],
    sitemap: `${SITE}/sitemap-index.xml`,
    host: SITE,
  };
}
