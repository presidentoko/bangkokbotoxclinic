// 클리닉이 요청해서 달아주는 홈 배너 광고.
// 광고라는 게 한눈에 보여야 한다: 점선 테두리 + 노란 바탕 + "AD" 표시, 순위 카드와 다른 모양.
// 순위·Trust Score 와 무관하다 — 점수 칸을 일부러 두지 않는다(광고에 우리 점수를 붙이면 추천처럼 읽힌다).
// 내용은 data/ad_banners.json 한 곳. 클리닉이 한 말 중 시술 이름만 쓰고 자격·인증 주장은 싣지 않는다.

import ads from "@/data/ad_banners.json";

type Lang = "en" | "ko" | "th";

type AdBanner = {
  id: string;
  focus: string;
  name: string;
  area: string;
  services: string[];
  links: { label: string; href: string }[];
};

const COPY: Record<Lang, { tag: string; title: string; note: string }> = {
  en: { tag: "AD", title: "Advertisement", note: "Sponsored placement. It does not affect our rankings or Trust Score." },
  ko: { tag: "광고", title: "광고", note: "광고 영역입니다. 순위와 Trust Score에는 영향을 주지 않습니다." },
  th: { tag: "โฆษณา", title: "โฆษณา", note: "พื้นที่โฆษณา ไม่มีผลต่ออันดับหรือคะแนน Trust Score" },
};

export function ClinicAdBanners({ focus, lang = "en" }: { focus: string; lang?: Lang }) {
  const list = (ads as AdBanner[]).filter((a) => a.focus === focus);
  if (list.length === 0) return null;
  const t = COPY[lang] ?? COPY.en;

  return (
    <aside
      aria-label={t.title}
      className="my-6 rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50 p-3 md:p-4"
    >
      <div className="flex items-center gap-2 mb-3">
        <span className="bg-amber-500 text-white text-[11px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded">
          {t.tag}
        </span>
        <span className="text-[11px] text-amber-900/80 leading-tight">{t.note}</span>
      </div>

      <div className={`grid gap-3 ${list.length > 1 ? "md:grid-cols-2" : ""}`}>
        {list.map((a) => (
          <div key={a.id} className="rounded-xl bg-white border border-amber-200 p-4 flex flex-col">
            <div className="text-base font-bold leading-snug">{a.name}</div>
            <div className="text-xs text-[var(--muted)] mt-0.5">{a.area}</div>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {a.services.map((s) => (
                <span key={s} className="text-xs bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                  {s}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 mt-4">
              {a.links.map((l, i) => (
                <a
                  key={l.href}
                  href={l.href}
                  target="_blank"
                  rel="sponsored nofollow noopener noreferrer"
                  className={
                    i === 0
                      ? "text-sm font-semibold bg-amber-500 text-white px-4 py-2 rounded-lg hover:bg-amber-600"
                      : "text-sm font-medium border border-amber-300 text-amber-900 px-4 py-2 rounded-lg hover:bg-amber-50"
                  }
                >
                  {l.label} ↗
                </a>
              ))}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}
