// 업종(TSIC 앞 2자리) 중앙값 대비 이 회사의 재무 위치.
//
// 왜 (2026-11-10): 공급사에게 사이트를 보여줄 때 가장 먼저 묻는 게
// "우리 업종 평균이랑 비교하면 우리는 어디쯤이냐" 였다. 숫자 원천은
// /blog/thai-manufacturer-finances-by-industry-2026 리포트와 같다:
// DBD 이름 완전일치(match_kind === "exact") 회사만, 최신 신고연도 재무.
// 퍼지 매칭 회사는 비교 대상에도, 표시 대상에도 넣지 않는다 (2026-10-26 오매칭 사고).

import type { MasterDb, Supplier } from "./types";

type DbdFin = {
  total_income?: number | null;
  net_profit?: number | null;
  total_asset?: number | null;
  total_equity?: number | null;
};

type DbdLoose = {
  match_kind?: string | null;
  tsic_code?: string | null;
  capital_thb?: number | null;
  registered_date?: string | null;
  financials?: DbdFin | null;
};

export const DIVISION_LABELS: Record<string, string> = {
  "10": "Food products",
  "11": "Beverages",
  "13": "Textiles",
  "14": "Apparel",
  "15": "Leather & footwear",
  "16": "Wood products",
  "17": "Paper products",
  "18": "Printing",
  "20": "Chemicals & cosmetics",
  "21": "Pharmaceuticals",
  "22": "Rubber & plastics",
  "23": "Non-metallic minerals",
  "24": "Basic metals",
  "25": "Fabricated metal products",
  "26": "Electronics",
  "27": "Electrical equipment",
  "28": "Machinery",
  "29": "Motor vehicles & parts",
  "30": "Other transport equipment",
  "31": "Furniture",
  "32": "Other manufacturing",
  "33": "Repair & installation",
  "41": "Building construction",
  "42": "Civil engineering",
  "43": "Specialised construction",
  "45": "Vehicle trade & repair",
  "46": "Wholesale trade",
  "47": "Retail",
  "49": "Land transport",
  "52": "Warehousing & logistics support",
};

export type Metric = {
  key: "revenue" | "margin" | "capital" | "age";
  label: string;
  me: number;
  median: number;
  /** 0–100: share of industry peers this company is at or above. */
  percentile: number;
  n: number;
};

export type FinanceBenchmark = {
  division: string;
  label: string;
  peers: number;
  metrics: Metric[];
};

const NOW_YEAR = new Date().getFullYear();

function dbdOf(s: Supplier): DbdLoose | null {
  return (s.dbd as unknown as DbdLoose) ?? null;
}

function isExact(s: Supplier): boolean {
  return dbdOf(s)?.match_kind === "exact";
}

function revenue(s: Supplier): number | null {
  const v = dbdOf(s)?.financials?.total_income;
  return typeof v === "number" && v > 0 ? v : null;
}
function margin(s: Supplier): number | null {
  const f = dbdOf(s)?.financials;
  if (!f || typeof f.total_income !== "number" || f.total_income <= 0) return null;
  if (typeof f.net_profit !== "number") return null;
  return (f.net_profit / f.total_income) * 100;
}
function capital(s: Supplier): number | null {
  const v = dbdOf(s)?.capital_thb;
  return typeof v === "number" && v > 0 ? v : null;
}
function age(s: Supplier): number | null {
  const d = dbdOf(s)?.registered_date;
  if (!d) return null;
  const y = Number(d.slice(0, 4));
  if (!y || y < 1900 || y > NOW_YEAR) return null;
  return NOW_YEAR - y;
}

function median(xs: number[]): number {
  const a = [...xs].sort((p, q) => p - q);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
function pctAtOrBelow(xs: number[], v: number): number {
  if (!xs.length) return 0;
  const below = xs.filter((x) => x <= v).length;
  return Math.round((below / xs.length) * 100);
}

type Group = { revenue: number[]; margin: number[]; capital: number[]; age: number[]; n: number };
let _groups: Map<string, Group> | null = null;

function groups(db: MasterDb): Map<string, Group> {
  if (_groups) return _groups;
  const out = new Map<string, Group>();
  for (const s of db.suppliers) {
    if (!isExact(s)) continue;
    const div = dbdOf(s)?.tsic_code?.slice(0, 2);
    if (!div) continue;
    let g = out.get(div);
    if (!g) { g = { revenue: [], margin: [], capital: [], age: [], n: 0 }; out.set(div, g); }
    g.n++;
    const r = revenue(s); if (r !== null) g.revenue.push(r);
    const m = margin(s);  if (m !== null) g.margin.push(m);
    const c = capital(s); if (c !== null) g.capital.push(c);
    const a = age(s);     if (a !== null) g.age.push(a);
  }
  _groups = out;
  return out;
}

/** Minimum peers with a value before we show a comparison for that metric. */
const MIN_PEERS = 10;

export function financeBenchmark(db: MasterDb, s: Supplier): FinanceBenchmark | null {
  if (!isExact(s)) return null;
  const div = dbdOf(s)?.tsic_code?.slice(0, 2);
  if (!div) return null;
  const g = groups(db).get(div);
  if (!g || g.n < MIN_PEERS) return null;

  const metrics: Metric[] = [];
  const add = (key: Metric["key"], label: string, me: number | null, xs: number[]) => {
    if (me === null || xs.length < MIN_PEERS) return;
    metrics.push({ key, label, me, median: median(xs), percentile: pctAtOrBelow(xs, me), n: xs.length });
  };
  add("revenue", "Annual revenue", revenue(s), g.revenue);
  add("margin", "Net profit margin", margin(s), g.margin);
  add("capital", "Registered capital", capital(s), g.capital);
  add("age", "Years since registration", age(s), g.age);

  if (metrics.length < 2) return null;
  return { division: div, label: DIVISION_LABELS[div] ?? `TSIC ${div}`, peers: g.n, metrics };
}
