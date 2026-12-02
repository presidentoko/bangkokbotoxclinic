// 언어별 내부 링크 경로.
//
// 2026-11-17: /th 페이지의 내부 링크가 거의 전부 영어 경로(/prices, /c/dental,
// /clinic/…, /d/…)로 빠지고 있었다. 링크를 만드는 곳은 전부 이 함수를 거친다.
// 로케일 변형이 실제로 있는 라우트만 접두사를 붙인다 — 없는 라우트(/city, /guide,
// /about, /best, /compare …)에 /th 를 붙이면 404 가 나므로 영어 경로 그대로 둔다.
//
// 새 /th·/ko 라우트를 만들면 아래 표와 components/SiteHeader.tsx 의
// LOCALIZED_ROUTE_PATTERNS 를 같이 고칠 것.

export type Lang = "en" | "ko" | "th";

const LOCALIZED_ROUTES: Record<Exclude<Lang, "en">, RegExp[]> = {
  th: [
    /^\/$/,
    /^\/c\/[^/]+\/?$/,
    /^\/c\/[^/]+\/[^/]+\/?$/,
    /^\/d\/[^/]+\/?$/,
    /^\/clinic\/[^/]+\/?$/,
    /^\/prices\/?$/,
    /^\/prices\/[^/]+\/?$/,
  ],
  // /ko 는 기존 접두사 규칙 그대로(홈·/c/[service]·/clinic/[id]).
  ko: [
    /^\/$/,
    /^\/c\/[^/]+\/?$/,
    /^\/clinic\/[^/]+\/?$/,
  ],
};

/** 이 언어 버전 라우트가 존재하는 경로인가. */
export function hasLocaleVariant(lang: Lang, path: string): boolean {
  if (lang === "en") return true;
  const bare = path.split(/[?#]/)[0] || "/";
  return LOCALIZED_ROUTES[lang].some((re) => re.test(bare));
}

/** `/c/dental` → lang=th 면 `/th/c/dental`. 로케일 변형이 없는 경로·외부 URL·
 *  이미 접두사가 붙은 경로는 그대로 돌려준다. */
export function localePath(lang: Lang | undefined, path: string): string {
  if (!lang || lang === "en" || !path.startsWith("/") || path.startsWith("//")) return path;
  if (path === `/${lang}` || path.startsWith(`/${lang}/`) || path.startsWith(`/${lang}?`) || path.startsWith(`/${lang}#`)) return path;
  if (!hasLocaleVariant(lang, path)) return path;
  const rest = path.slice(1);
  if (rest === "" ) return `/${lang}`;
  if (rest.startsWith("?") || rest.startsWith("#")) return `/${lang}${rest}`;
  return `/${lang}/${rest}`;
}
