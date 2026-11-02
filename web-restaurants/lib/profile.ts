// 식당 프로필 — 원본 리뷰를 집계해야만 나오는 사실들.
//
// 구글 패널이 주는 건 별점 평균, 리뷰 수, `฿฿` 같은 기호다. 이 모듈이 만드는 건
// 그 안에 없다: 누가 쓰나(언어), 신고된 1인당 지출, 어디서 점수를 잃나(음식 /
// 서비스 / 분위기), 기다리나, 시끄럽나. 원자료는 같지만 집계는 우리만 갖는다.
//
// 규칙은 전부 여기 있다. 화면(components/DinerProfile.tsx), 사이트맵 게이트
// (lib/site.ts), 감사(scripts/verdict-audit.mjs)가 같은 함수를 본다 — 각자 따로
// 조건을 쓰면 어긋나도 아무도 모르는 일이 이 레포에서 이미 두 번 있었다.
//
// 원칙: 표본이 작으면 말하지 않는다. 모든 사실은 n 을 달고 나온다.

import type { Insights, Restaurant } from "@/lib/types";

/** 언어 비교는 양쪽 다 이만큼은 있어야 한다. 한쪽이 3건이면 평균이 아니라 일화다. */
export const LANG_MIN_SIDE = 8;
/** 구성(몇 % 가 태국어)을 말하려면 본문 있는 리뷰가 이만큼은 필요하다. */
export const MIX_MIN_TEXT = 15;
/** 두 집단 평점이 이만큼 벌어져야 "다르다"고 쓴다. */
export const LANG_GAP_MIN = 0.5;
/**
 * 그리고 우연이 아니어야 한다. 양쪽 8건씩이면 별점 SD(~1.0) 때문에 평균 차이의
 * 오차가 ±0.5 라서 격차 0.7 은 우연히도 나온다.
 *
 * 기준을 z>=3 으로 둔 이유는 다중 비교다. 이 검정을 878개 식당에 동시에 건다.
 * 보통의 z>=2(5%)를 쓰면 아무 차이가 없어도 약 44곳이 "갈린다"고 찍힌다. 실존
 * 업소에 대한 공개 주장이라 가짜 양성이 이 정도면 안 된다. z>=3(0.3%)이면 우연히
 * 걸리는 곳이 2~3곳이다. 놓치는 진짜가 있어도 말을 아끼는 쪽을 택했다.
 */
export const LANG_GAP_Z = 3;

type LangStats = NonNullable<Insights["lang"]>;

/** 외국어 - 태국어 평균 차이와 Welch z. 계산할 수 없으면 null. */
export function langGap(l: LangStats | undefined): { gap: number; z: number } | null {
  if (!l || l.th_avg == null || l.foreign_avg == null) return null;
  if (l.th_n < LANG_MIN_SIDE || l.foreign_n < LANG_MIN_SIDE) return null;
  if (l.th_sd == null || l.foreign_sd == null) return null;
  const se = Math.sqrt((l.th_sd ** 2) / l.th_n + (l.foreign_sd ** 2) / l.foreign_n);
  // 한쪽이 전부 같은 별점이면 SD 가 0 이라 se 가 0 에 가깝다. z 가 무한대로 튀지
  // 않게 하한을 둔다 — 5건 연속 5점이 "확실한 차이"처럼 보이면 안 된다.
  const gap = l.foreign_avg - l.th_avg;
  return { gap, z: gap / Math.max(se, 0.15) };
}
/** 세부 평점 중 가장 낮은 항목을 짚으려면 최고와 이만큼은 벌어져야 한다. */
export const SUB_SPREAD_MIN = 0.3;
/** 최빈 지출 구간을 "대부분"이라고 부르려면 이 비율은 넘어야 한다. */
export const SPEND_CONSENSUS = 0.4;

/** 음식−서비스는 같은 리뷰 안의 쌍 차이다. 이만큼의 쌍이 있어야 말한다. */
export const FS_MIN_PAIRS = 15;
/**
 * 음식−서비스는 약 3,600곳에 동시에 건다. 878곳에 z>=3 을 걸어도 우연히 2~3곳이
 * 걸리는데 여기는 같은 z 로는 가짜가 7~8곳 섞인다. 3.5 로 올린다.
 */
export const FS_Z = 3.5;
export const FS_GAP_MIN = 0.4;

/** 음식 − 서비스 평균 차이와 짝지은 z. 계산할 수 없으면 null. */
export function fsGap(ins: Insights | null | undefined): { d: number; z: number; n: number } | null {
  const fs = ins?.fs;
  if (!fs || fs.d == null || fs.sd == null || fs.n < FS_MIN_PAIRS) return null;
  // 쌍의 차이가 전부 같으면 SD 가 0 이라 z 가 무한대로 튄다 — 하한을 둔다.
  const se = Math.max(fs.sd / Math.sqrt(fs.n), 0.08);
  return { d: fs.d, z: fs.d / se, n: fs.n };
}

export type FactKind = "mix" | "langgap" | "spend" | "sub" | "wait" | "ambience" | "owner";

export type Fact = {
  kind: FactKind;
  label: string;   // 항목 이름 (예: "Who reviews it")
  text: string;    // 한 문장
  n: number;       // 근거 표본 수 — 화면에 같이 보여준다
  /** 이 사실이 집계 페이지에 실려 있으면 그리로 가는 링크. 내부 링크 겸 출처 공개. */
  href?: string;
  hrefLabel?: string;
};

const LANG_NAME: Record<string, string> = {
  en: "English", ko: "Korean", ja: "Japanese", zh: "Chinese", ru: "Russian",
  fr: "French", de: "German", es: "Spanish", it: "Italian", ms: "Malay",
  id: "Indonesian", vi: "Vietnamese", ar: "Arabic", he: "Hebrew", hi: "Hindi",
  pt: "Portuguese", nl: "Dutch", sv: "Swedish", pl: "Polish", tr: "Turkish",
};

function langList(codes: string[]): string {
  const names = codes.map((c) => LANG_NAME[c]).filter(Boolean);
  if (names.length === 0) return "other languages";
  return names.join(", ");
}

function baht(n: number): string {
  return `฿${n.toLocaleString("en-US")}`;
}

function band(lo: number, hi: number | null): string {
  return hi == null ? `${baht(lo)}+` : `${baht(lo)}–${hi.toLocaleString("en-US")}`;
}

function mixFact(ins: Insights): Fact | null {
  const l = ins.lang;
  if (!l) return null;
  const total = l.th_n + l.foreign_n;
  if (total < MIX_MIN_TEXT) return null;
  const thaiPct = Math.round((l.th_n / total) * 100);
  const text =
    l.foreign_n === 0
      ? `All ${total} reviews with text are written in Thai.`
      : `${thaiPct}% of reviews with text are written in Thai, ${100 - thaiPct}% in ${langList(l.top_foreign)}.`;
  return { kind: "mix", label: "Who reviews it", text, n: total };
}

function langGapFact(ins: Insights): Fact | null {
  const l = ins.lang;
  const g = langGap(l);
  if (!l || !g || l.th_avg == null || l.foreign_avg == null) return null;
  if (Math.abs(g.gap) < LANG_GAP_MIN || Math.abs(g.z) < LANG_GAP_Z) return null;
  const gap = g.gap;
  const hi = gap > 0 ? "other-language" : "Thai-language";
  const lo = gap > 0 ? "Thai-language" : "other-language";
  const hiAvg = gap > 0 ? l.foreign_avg : l.th_avg;
  const loAvg = gap > 0 ? l.th_avg : l.foreign_avg;
  const hiN = gap > 0 ? l.foreign_n : l.th_n;
  const loN = gap > 0 ? l.th_n : l.foreign_n;
  return {
    kind: "langgap",
    label: "Thai vs. foreign reviewers",
    text: `${hi} reviewers average ${hiAvg.toFixed(1)}★ (${hiN} reviews); ${lo} reviewers average ${loAvg.toFixed(1)}★ (${loN}).`,
    n: l.th_n + l.foreign_n,
    href: "/insights/thai-vs-foreign-reviewers",
    hrefLabel: "One of the few restaurants where the two groups clearly split — see how we counted",
  };
}

function spendFact(ins: Insights): Fact | null {
  const s = ins.spend;
  if (!s || s.of < 5) return null;
  const [lo, hi, c] = s.bands[0];
  if (c / s.of >= SPEND_CONSENSUS) {
    return {
      kind: "spend",
      label: "What diners say they spend",
      text: `${band(lo, hi)} per person — reported by ${c} of ${s.of} diners who gave a figure.`,
      n: s.of,
    };
  }
  // 합의가 없으면 한 구간을 단언하지 않는다. 시험에서 최빈 구간이 11명 중 2명인
  // 곳이 있었다 — 그걸 "일반적 지출"로 쓰면 틀린 안내가 된다.
  if (s.mid == null) return null;
  return {
    kind: "spend",
    label: "What diners say they spend",
    text: `Reports vary; the median is about ${baht(s.mid)} per person (${s.of} diners gave a figure).`,
    n: s.of,
  };
}

function subFact(ins: Insights): Fact | null {
  const s = ins.sub;
  if (!s) return null;
  const parts = (["food", "service", "atmosphere"] as const)
    .filter((k) => s[k])
    .map((k) => ({ k, avg: s[k]!.avg, n: s[k]!.n }));
  if (parts.length < 3) return null;
  const sorted = [...parts].sort((a, b) => a.avg - b.avg);
  const spread = sorted[2].avg - sorted[0].avg;
  const nMin = Math.min(...parts.map((p) => p.n));
  const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
  const line = parts.map((p) => `${cap(p.k)} ${p.avg.toFixed(1)}`).join(" · ");
  const note =
    spread >= SUB_SPREAD_MIN ? ` Lowest: ${sorted[0].k} (${spread.toFixed(1)} below its best score).` : "";
  // 같은 리뷰 안에서 음식이 서비스보다 유의하게 높은 곳이면 집계 페이지로 잇는다.
  const g = fsGap(ins);
  const flagged = g != null && Math.abs(g.d) >= FS_GAP_MIN && Math.abs(g.z) >= FS_Z;
  return {
    kind: "sub",
    label: "Where it scores",
    text: `${line}.${note}`,
    n: nMin,
    ...(flagged
      ? { href: "/insights/food-vs-service", hrefLabel: "Food and service clearly differ here — see how we compared them" }
      : {}),
  };
}

function waitFact(ins: Insights): Fact | null {
  const w = ins.wait;
  if (!w) return null;
  const v = w.v.toLowerCase();
  if (v.includes("no wait")) {
    return { kind: "wait", label: "Waiting", text: `${w.n} of ${w.of} diners who mention waiting report no wait.`, n: w.of };
  }
  return { kind: "wait", label: "Waiting", text: `Diners most often report ${w.v.toLowerCase()} (${w.n} of ${w.of}).`, n: w.of };
}

function ambienceFact(ins: Insights): Fact | null {
  const bits: string[] = [];
  let n = 0;
  for (const [key, label] of [["noise", "Noise"], ["parking", "Parking"], ["seat", "Seating"]] as const) {
    const f = ins[key];
    // 과반이 같은 말을 해야 사실로 쓴다. 3명이 시끄럽다 하고 4명이 조용하다 하면 말할 게 없다.
    if (f && f.n / f.of >= 0.5) {
      bits.push(`${label}: ${f.v.toLowerCase()} (${f.n} of ${f.of})`);
      n = Math.max(n, f.of);
    }
  }
  return bits.length ? { kind: "ambience", label: "What reviewers note", text: `${bits.join("; ")}.`, n } : null;
}

function ownerFact(ins: Insights): Fact | null {
  const o = ins.owner;
  // 답글이 0 인 경우는 쓰지 않는다. 수집에서 빠졌을 가능성을 배제할 수 없고,
  // 실존 업소에 "답하지 않는다"고 쓰는 건 근거가 더 필요하다. 있는 것만 말한다.
  if (!o || o.replied < 3 || o.of < 15) return null;
  const low =
    o.low_n >= 5 ? ` It replied to ${o.low_replied} of the ${o.low_n} reviews rated 3★ or lower.` : "";
  return { kind: "owner", label: "Owner replies", text: `The owner replied to ${o.replied} of ${o.of} reviews we analysed.${low}`, n: o.of };
}

/** 이 식당 페이지에 보여줄 사실들. 비어 있을 수 있다. */
export function profileFacts(r: Pick<Restaurant, "insights">): Fact[] {
  const ins = r.insights;
  if (!ins) return [];
  return [mixFact(ins), langGapFact(ins), spendFact(ins), subFact(ins), waitFact(ins), ambienceFact(ins), ownerFact(ins)]
    .filter((f): f is Fact => f !== null);
}

/** 사이트맵에 낼 만큼 구글에 없는 정보가 있나. 사실 두 개 이상. */
export const PROFILE_MIN_FACTS = 2;
export function hasProfile(r: Pick<Restaurant, "insights">): boolean {
  return profileFacts(r).length >= PROFILE_MIN_FACTS;
}

/**
 * 검색결과 설명문 맨 앞에 넣을 짧은 숫자들. 구글 패널에 없는 것만 고른다.
 *
 * 설명문은 앞 155자쯤만 보인다. 예전엔 8,625장 모두 끝이 똑같은 문장이었다
 * ("We read the reviews so you don't have to ..."). 식당마다 다른 숫자를 앞에 두면
 * 같은 이름을 검색한 결과 중 이 페이지만 다른 걸 약속한다.
 * 사실이 없으면 빈 배열이다 — 억지로 채우지 않는다.
 */
export function snippetBits(
  r: Pick<Restaurant, "insights" | "local_rating" | "rating">
): string[] {
  const out: string[] = [];
  const lr = r.local_rating;
  if (lr && lr.rating_count >= 20 && r.rating) {
    out.push(`Wongnai ${lr.rating.toFixed(1)}★ vs Google ${r.rating.toFixed(1)}★`);
  }
  const ins = r.insights;
  const sp = ins?.spend;
  if (sp && sp.of >= 5) {
    const [lo, hi, c] = sp.bands[0];
    if (c / sp.of >= SPEND_CONSENSUS) out.push(`diners report ${band(lo, hi)} per person`);
    else if (sp.mid != null) out.push(`diners report about ${baht(sp.mid)} per person`);
  }
  const l = ins?.lang;
  if (l && l.th_n + l.foreign_n >= MIX_MIN_TEXT) {
    out.push(`${Math.round((l.th_n / (l.th_n + l.foreign_n)) * 100)}% of reviews written in Thai`);
  }
  return out.slice(0, 3);
}
