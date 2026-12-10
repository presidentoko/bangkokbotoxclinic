// 리뷰 불만 신호 마이닝 (2026-09-04 verdict.ts 에서 시작, 2026-11-17 여기로 분리).
//
// 의존성 없는 파일 — scripts/build-data.mjs 가 빌드 때 "읽은 리뷰 전부"에 돌려
// place.complaints 로 저장하고, lib/verdict.ts 는 그 숫자로 판정한다.
//
// 2026-11-17 사장님 점검으로 바뀐 것:
//  - 문장 단위로 본다. 불만 단어가 있어도 그 문장이 식당·객실·프런트·머리 감기·네일
//    얘기면 마사지 불만이 아니다(Coral Cove 식당, Aurora 머리 감기).
//  - "it's considered rude to talk during a massage" 같은 일반론·가정은 불만이 아니다(Wanta).
//  - 숙박업소는 문장에 마사지·스파·테라피스트가 직접 나와야만 센다.
//  - 화면에는 유형과 건수만 낸다. 리뷰 원문 인용은 이 모듈 밖으로 나가지 않는다
//    (태국 명예훼손은 형사다 — "scam" 원문을 업소 이름 옆에 싣지 않는다).

export type FlagKey = "overcharge" | "tipPressure" | "upsell" | "hygiene" | "rude";
export const FLAG_KEYS: FlagKey[] = ["overcharge", "tipPressure", "upsell", "hygiene", "rude"];

// 리뷰는 사실상 전부 영어(EN 로케일 스크랩). 패턴은 일부러 구체적인 구문으로 좁게 —
// 좁게 잡아 놓치는 쪽이 오탐으로 신뢰를 잃는 쪽보다 낫다.
const FLAG_PATTERNS: Record<FlagKey, RegExp[]> = {
  overcharge: [
    /overcharg\w*/i, /over-?priced/i, /rip-?\s?off/i, /ripped\s+(me|us)\s+off/i,
    /\bscam\w*/i, /tourist\s+price/i, /double\s+the\s+price/i, /hidden\s+(charge|fee|cost)/i,
    /charged\s+(me|us)\s+(more|extra|double)/i, /price\s+(was\s+)?different\s+from/i,
    /โกง/, /แพงเกินไป/, /คิดเงินเกิน/,
  ],
  tipPressure: [
    /forc\w+\s+(a\s+|me\s+to\s+|us\s+to\s+)?tip/i, /demand\w*\s+(a\s+)?tip/i,
    /ask\w*\s+for\s+(a\s+|more\s+)?tip/i, /pressur\w+\s+\w*\s?tip/i,
    /mandatory\s+tip/i, /tip\s+(was|is)\s+(required|expected|demanded)/i,
    /insist\w*\s+on\s+(a\s+)?tip/i, /beg\w*\s+for\s+(a\s+)?tip/i, /บังคับทิป/,
  ],
  upsell: [
    /upsell\w*/i, /hard\s+sell/i, /\bpushy\b/i, /pressur\w+\s+(me|us)\s+to\s+buy/i,
    /kept\s+trying\s+to\s+sell/i, /forc\w+\s+(me|us)\s+to\s+buy/i, /aggressive\w*\s+sell/i,
    /ยัดเยียดขาย/,
  ],
  hygiene: [
    /\bdirty\b/i, /not\s+clean\b/i, /unhygienic/i, /unsanitary/i, /\bfilthy\b/i,
    /cockroach/i, /bed\s?bug/i, /smell\w*\s+(bad|terrible|awful|musty)/i, /\bmoldy?\b/i,
    /สกปรก/, /ไม่สะอาด/,
  ],
  rude: [
    /\brude\w*/i, /unfriendly/i, /disrespect\w*/i, /yell\w*\s+at/i, /bad\s+attitude/i,
    /treated\s+(me|us)\s+(badly|poorly)/i, /หยาบคาย/,
  ],
};

// "no scam", "never asked for tip", "not dirty" — 부정 맥락은 신호가 아니다.
const NEGATION = /(?:\bno\b|\bnot\b|\bnever\b|\bwithout\b|didn'?t|don'?t|wasn'?t|weren'?t|isn'?t|aren'?t|zero|far from)[\s\w]{0,20}$/i;

// 일반론·가정: "it's considered rude to talk", "would be rude", "if you ... they can be rude".
// "it's dirty" 는 진짜 불만이라 "it's" 자체는 표지로 쓰지 않는다.
const GENERIC_BEFORE = /\b(?:consider(?:ed|s)?|would\s+be|could\s+be|might\s+be|if\s+you|in\s+(?:thai|their|our|the)\s+culture)\b[^.!?\n]{0,25}$/i;
// "rude to talk/ask/..." — 행동에 대한 일반론. "rude to me/us/customers" 는 진짜 불만이라 남긴다.
const GENERIC_AFTER = /^\s+to\s+(?:talk|speak|ask|be|use|call|leave|eat|point|touch|not|have|make|interrupt|say|refuse|walk|go|do|take|keep|stare|shout|wear|answer|chat|text|look|arrive|cancel|show)\b/i;

// 불만이 마사지·스파 서비스 얘기인지 가르는 단어.
const SERVICE = /\b(?:massages?|masseur|masseuse|masseurs|therapists?|treatments?|spa|scrub|facial|reflexology|foot|oil|pressure|session|sauna|steam|aroma\w*)\b|นวด|สปา/i;
// 숙박업소에선 더 엄격하게: 이름의 "Resort & Spa" 가 아니라 서비스 자체가 나와야 한다.
const SERVICE_STRICT = /\b(?:massages?|masseur|masseuse|masseurs|therapists?|(?:spa|massage)\s+(?:staff|treatment|service|area|room|reception|manager)|treatments?)\b|นวด/i;
// 다른 사업 얘기(식당·객실·교통·미용).
const OFF_TOPIC = /\b(?:restaurant|food|meals?|breakfast|lunch|dinner|menu|waiters?|waitress|chef|drinks?|cocktails?|bar|bartender|coffee|cafe|hotel|resort|check[- ]?in|check[- ]?out|reception(?:ist)?|front\s+desk|lobby|pool|bungalows?|housekeeping|wi-?fi|parking|taxi|airport|shuttle|hair\s*wash|haircut|hair|salon|nails?|manicure|pedicure|lash(?:es)?|eyelash|wax(?:ing)?)\b/i;

/** 매치 위치를 포함한 문장. 문장이 짧으면("Rip-off!") 바로 앞 문장까지 붙인다. */
function sentenceAround(text: string, idx: number, len: number): string {
  const isEnd = (c: string) => c === "." || c === "!" || c === "?" || c === "\n";
  let s = idx;
  while (s > 0 && !isEnd(text[s - 1])) s--;
  let e = idx + len;
  while (e < text.length && !isEnd(text[e])) e++;
  let sentence = text.slice(s, e + 1);
  if (sentence.trim().length < 40 && s > 1) {
    let p = s - 1;
    while (p > 0 && !isEnd(text[p - 1])) p--;
    sentence = text.slice(p, e + 1);
  }
  return sentence;
}

export type ScanOptions = { lodging?: boolean };

/** 이 리뷰가 key 유형의 불만인가. ★5 리뷰("다른 데는 바가지인데 여긴…")는 세지 않는다. */
export function reviewComplains(
  review: { text?: string | null; rating?: number | null },
  key: FlagKey,
  opts: ScanOptions = {},
): boolean {
  const text = review.text;
  if (!text) return false;
  if (review.rating == null || review.rating > 4) return false;
  // 리뷰 전체가 다른 서비스(매니큐어·식당) 얘기이고 마사지·스파가 한 번도 안 나오면
  // 문장 단위로 걸러지지 않은 불만("The staff was unfriendly.")도 세지 않는다.
  if (!opts.lodging && OFF_TOPIC.test(text) && !SERVICE.test(text)) return false;
  for (const pat of FLAG_PATTERNS[key]) {
    const re = new RegExp(pat.source, pat.flags.includes("g") ? pat.flags : pat.flags + "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const before = text.slice(Math.max(0, m.index - 40), m.index);
      const after = text.slice(m.index + m[0].length, m.index + m[0].length + 30);
      if (NEGATION.test(before)) continue;
      if (GENERIC_BEFORE.test(before) || (key === "rude" && GENERIC_AFTER.test(after))) continue;
      const sentence = sentenceAround(text, m.index, m[0].length);
      if (opts.lodging) {
        if (!SERVICE_STRICT.test(sentence)) continue;
      } else if (OFF_TOPIC.test(sentence) && !SERVICE.test(sentence)) {
        continue;
      }
      return true;
    }
  }
  return false;
}

export type ComplaintCounts = {
  /** 읽은(텍스트 있는) 리뷰 수 — 비율의 분모 */
  analysed: number;
  counts: Partial<Record<FlagKey, number>>;
};

export function countComplaints(
  reviews: { text?: string | null; rating?: number | null }[],
  opts: ScanOptions = {},
): ComplaintCounts {
  const withText = (reviews ?? []).filter((r) => r?.text);
  const counts: Partial<Record<FlagKey, number>> = {};
  for (const key of FLAG_KEYS) {
    let n = 0;
    for (const r of withText) if (reviewComplains(r, key, opts)) n++;
    if (n > 0) counts[key] = n;
  }
  return { analysed: withText.length, counts };
}

// ---------- 공개 기준 (3번: 건수가 아니라 비율) ----------
// 예전엔 "★4 이하 리뷰 2건"이면 경보였다 → 리뷰 3,021개 ★4.8 Napa Massage 가
// 불친절 3건으로 걸렸다. 이제 읽은 리뷰 대비 비율 + 최소 건수 둘 다 넘어야 한다.
export const FLAG_MIN_COUNT = 3;
export const FLAG_MIN_RATE = 0.05; // 읽은 리뷰의 5%
export const FLAG_MIN_ANALYSED = 20; // 이보다 적게 읽었으면 비율을 믿지 않는다

export function isFlagged(count: number, analysed: number): boolean {
  return analysed >= FLAG_MIN_ANALYSED && count >= FLAG_MIN_COUNT && count / analysed >= FLAG_MIN_RATE;
}
