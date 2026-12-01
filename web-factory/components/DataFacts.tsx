// "By the numbers" — 노출은 많은데 50~70위에 머문 대표 페이지에 붙이는 고유 숫자 블록.
//
// 왜 (2026-12-01 GSC 진단): /c/logistics(55위), /best/industrial-estates(57위),
// /c/food_mfg(74위)는 목록 페이지라 구글맵·다른 디렉토리와 다를 게 없었다.
// 여기 숫자는 우리 데이터에서만 나온다 — 업종별 연락처 공개율(lib/dataHub.json),
// DBD 재무 신고 집계(public/report/industry_finances_2026-11.csv). 출처는 /data.
// 숫자를 여기 손으로 적지 말 것 — 둘 다 빌드 때 읽는다.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import hub from "@/lib/dataHub.json";

type Fin = { industry: string; companies: number; revenue: number; profitable: number; margin: number; age: number };

let _fin: Map<string, Fin> | null = null;
function finance(): Map<string, Fin> {
  if (_fin) return _fin;
  const csv = readFileSync(join(process.cwd(), "public", "report", "industry_finances_2026-11.csv"), "utf8");
  const [head, ...rows] = csv.trim().split(/\r?\n/);
  const cols = head.split(",");
  const at = (r: string[], k: string) => r[cols.indexOf(k)];
  _fin = new Map(rows.map((line) => {
    const r = line.split(",");
    return [at(r, "tsic_division"), {
      industry: at(r, "industry"), companies: Number(at(r, "companies")),
      revenue: Number(at(r, "median_revenue_thb_m")), profitable: Number(at(r, "pct_profitable")),
      margin: Number(at(r, "median_net_margin_pct")), age: Number(at(r, "median_age_years")),
    }];
  }));
  return _fin;
}

type Topic = "logistics" | "warehouse" | "food_mfg" | "industrial-estates";
const DIVISION: Partial<Record<Topic, string>> = { logistics: "52", warehouse: "52", food_mfg: "10" };

function facts(topic: Topic): string[] {
  const out: string[] = [];
  const c = hub.contact.find((x) => x.key === topic);
  if (c) {
    out.push(`${c.phone}% of the ${c.n.toLocaleString("en-US")} ${c.label.toLowerCase()} businesses we list publish a phone number, ${c.website}% a website and ${c.email}% an email address.`);
  }
  const div = DIVISION[topic];
  const f = div ? finance().get(div) : undefined;
  if (f) {
    out.push(`Registry filings of ${f.companies} ${f.industry.toLowerCase()} companies in our directory show a median annual revenue of THB ${f.revenue} million and a median net margin of ${f.margin}%. ${f.profitable}% reported a profit.`);
    out.push(`The median company in this group was registered ${f.age} years ago.`);
  }
  if (topic === "industrial-estates") {
    const top = hub.capital.slice(0, 3);
    const bkk = hub.capital.find((x) => x.name === "Bangkok");
    out.push(`Companies registered in ${top.map((x) => x.name).join(", ")} have the highest median registered capital in our directory (THB ${top.map((x) => x.median_m).join("M, ")}M)${bkk ? `, against THB ${bkk.median_m}M in Bangkok` : ""}. Heavy industry sits in the eastern estates.`);
    out.push(`Five provinces hold ${hub.top5_share}% of the ${hub.total.toLocaleString("en-US")} suppliers we list: ${hub.provinces.slice(0, 5).map((p) => p.name).join(", ")}.`);
  }
  return out;
}

export function DataFacts({ topic }: { topic: Topic }) {
  const list = facts(topic);
  if (!list.length) return null;
  return (
    <section className="mb-8 rounded-xl border border-[var(--border)] bg-white p-5">
      <h2 className="text-xs font-bold uppercase tracking-widest text-[var(--muted)] mb-3">By the numbers</h2>
      <ul className="space-y-2 leading-relaxed list-disc pl-5">
        {list.map((t) => <li key={t}>{t}</li>)}
      </ul>
      <p className="text-xs text-[var(--muted)] mt-3">
        Computed by Thai Supply Hub from our supplier directory and Thailand&apos;s DBD company registry.{" "}
        <a className="underline" href="/data">Method, tables and CSV downloads</a>
        {DIVISION[topic] && <> · <a className="underline" href="/blog/thai-manufacturer-finances-by-industry-2026">finances by industry</a></>}.
      </p>
    </section>
  );
}
