// 2026-11-27: 인용용 통계 허브. 숫자는 전부 lib/dataHub.json (scripts/build_data_hub.py) 에서 온다 —
// 여기에 숫자를 손으로 적지 말 것. 각 절은 "질문 → 한 문장 답 → 표" 순서라
// 검색·AI 답변이 문장 하나만 떼어 가도 출처와 표본이 같이 따라간다.

import type { Metadata } from "next";
import hub from "@/lib/dataHub.json";
import { BreadcrumbJsonLd, FaqJsonLd } from "@/components/JsonLd";
import { AdSlot } from "@/components/AffiliateSlot";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://thaisupplyhub.com";
const n = (x: number) => x.toLocaleString("en-US");
const updated = hub.generated_at.slice(0, 10);
const r = hub.registry;
const w = hub.website;
const capTop = hub.capital[0];
const capBkk = hub.capital.find((c) => c.name === "Bangkok");
const ageYoung = hub.age[0];
const ageOld = hub.age[hub.age.length - 1];
const revRatio = (hub.web_rev.with.median_m / hub.web_rev.without.median_m).toFixed(1);

export const metadata: Metadata = {
  title: `Thailand Factory & Supplier Statistics ${hub.year} — Original Data`,
  description: `Original statistics on ${n(hub.total)} Thai B2B suppliers and ${n(r.matched)} company-registry filings: contact rates, dead websites, registered capital by province, profitability by company age. Free to cite, CSV downloads.`,
  alternates: { canonical: "/data" },
};

const FAQS = [
  {
    q: "What share of Thai suppliers have a website?",
    a: `${hub.contact_overall.website}% of the ${n(hub.total)} Thai B2B suppliers in the Thai Supply Hub directory list a website, ${hub.contact_overall.phone}% list a phone number and ${hub.contact_overall.email}% have a public email address (as of ${updated}).`,
  },
  {
    q: "How many Thai factory websites are dead?",
    a: `When we tested ${n(w.own_sites)} supplier-owned websites on ${w.checked_at}, ${w.dead_pct}% were dead (domain gone, 404, refused connection or parked) and ${w.ok_pct}% loaded normally.`,
  },
  {
    q: "Which Thai province has the largest factories by registered capital?",
    a: `${capTop.name} has the highest median registered capital among provinces with at least 20 registry-matched suppliers: THB ${capTop.median_m} million (${capTop.n} companies)${capBkk ? `, against THB ${capBkk.median_m} million in Bangkok` : ""}.`,
  },
  {
    q: "Are older Thai companies more likely to be profitable?",
    a: `Yes, in our sample. ${ageOld.profitable}% of suppliers registered ${ageOld.label.toLowerCase()} ago reported a profit in their latest filing, against ${ageYoung.profitable}% of those registered under 10 years ago.`,
  },
  {
    q: "Can I use these numbers?",
    a: "Yes. The statistics and CSV files on this page are free to use under CC BY 4.0. Please credit Thai Supply Hub and link to thaisupplyhub.com/data.",
  },
];

function Stat({ id, q, a, children }: { id: string; q: string; a: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section id={id} className="mb-10 scroll-mt-20">
      <h2 className="text-xl md:text-2xl font-bold tracking-tight mb-2">{q}</h2>
      <p className="leading-relaxed mb-4">{a}</p>
      {children}
    </section>
  );
}

function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="overflow-x-auto border border-[var(--border)] rounded-xl bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left border-b border-[var(--border)] bg-slate-50">
            {head.map((h, i) => (
              <th key={h} scope="col" className={`px-3 py-2 font-semibold ${i ? "text-right" : ""}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={String(row[0])} className="border-b border-[var(--border)] last:border-0">
              {row.map((c, i) => (
                <td key={i} className={`px-3 py-2 ${i ? "text-right tabular-nums" : ""}`}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const Csv = ({ file }: { file: string }) => (
  <p className="text-xs text-[var(--muted)] mt-2">
    <a className="underline" href={`/data/${file}`} download>Download CSV</a>
  </p>
);

export default function DataPage() {
  const dataset = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `Thailand B2B Supplier Statistics ${hub.year}`,
    description: `Aggregate statistics on ${n(hub.total)} Thai B2B suppliers (manufacturers, warehouses, logistics firms) and ${n(r.matched)} suppliers matched by exact name to Thailand's DBD company registry: contact rates by industry, website survival, registered capital by province, profitability by company age.`,
    url: `${SITE}/data`,
    dateModified: hub.generated_at,
    license: "https://creativecommons.org/licenses/by/4.0/",
    isAccessibleForFree: true,
    creator: { "@id": `${SITE}#organization` },
    publisher: { "@id": `${SITE}#organization` },
    spatialCoverage: { "@type": "Place", name: "Thailand" },
    variableMeasured: [
      "Share of suppliers with a website, phone number and email",
      "Share of supplier websites that no longer load",
      "Median registered capital by province",
      "Share of companies reporting a profit, by company age",
      "Median revenue with and without a website",
    ],
    distribution: [
      "suppliers_by_province.csv",
      "contactability_by_category.csv",
      "registered_capital_by_province.csv",
      "profitability_by_company_age.csv",
    ].map((f) => ({ "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: `${SITE}/data/${f}` })),
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <nav className="text-sm text-[var(--muted)] mb-4">
        <a href="/" className="hover:text-[var(--fg)]">Home</a>
        <span className="mx-2">›</span>
        <span>Data</span>
      </nav>

      <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-3">
        Thailand factory and supplier statistics, {hub.year}
      </h1>
      <p className="text-[var(--muted)] leading-relaxed mb-3">
        Numbers we computed ourselves from {n(hub.total)} Thai B2B suppliers in this directory and{" "}
        {n(r.matched)} of them matched by exact name to Thailand&apos;s company registry (DBD), with filed
        financials for {n(r.with_financials)}. Updated {updated}.
      </p>
      <p className="text-sm bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-10 leading-relaxed">
        <strong>Free to cite.</strong> Everything here is CC BY 4.0. Credit &quot;Thai Supply Hub&quot; and link to{" "}
        <span className="font-mono text-xs">thaisupplyhub.com/data</span>. These figures describe the companies in
        our directory, not every company in Thailand. See <a className="underline" href="#method">the method</a>.
      </p>

      <Stat
        id="contact"
        q="How many Thai suppliers can you actually reach online?"
        a={<>
          Of {n(hub.total)} suppliers, <strong>{hub.contact_overall.phone}% list a phone number</strong>,{" "}
          <strong>{hub.contact_overall.website}% list a website</strong> and only{" "}
          <strong>{hub.contact_overall.email}% have a public email address</strong>. {hub.contact_overall.none}% list
          none of the three. For most Thai factories, the phone is the only working channel.
        </>}
      >
        <Table
          head={["Industry", "Suppliers", "Website", "Phone", "Email"]}
          rows={hub.contact.map((c) => [c.label, n(c.n), `${c.website}%`, `${c.phone}%`, `${c.email}%`])}
        />
        <Csv file="contactability_by_category.csv" />
      </Stat>

      <Stat
        id="dead-websites"
        q="How many Thai factory websites are dead?"
        a={<>
          We tested {n(w.own_sites)} supplier-owned websites on {w.checked_at}. <strong>{w.dead_pct}% were dead</strong>{" "}
          (domain no longer resolves, page not found, connection refused or domain parked), {w.error_pct}% returned
          another error such as an expired security certificate, and {w.ok_pct}% loaded normally. A further{" "}
          {n(w.platform_links)} suppliers use a Facebook or other platform page as their website; those are not
          counted here.
        </>}
      >
        <Table
          head={["Result", "Websites", "Share"]}
          rows={[
            ["Loads normally", n(w.ok), `${w.ok_pct}%`],
            ["Dead", n(w.dead), `${w.dead_pct}%`],
            ["Other error", n(w.error), `${w.error_pct}%`],
          ]}
        />
      </Stat>

      <Stat
        id="provinces"
        q="Where are Thai suppliers concentrated?"
        a={<>
          Five provinces hold <strong>{hub.top5_share}% of the suppliers</strong> in the directory:{" "}
          {hub.provinces.slice(0, 5).map((p) => p.name).join(", ")}. Bangkok and the Eastern Seaboard
          (Chon Buri, Rayong) dominate.
        </>}
      >
        <Table
          head={["Province", "Suppliers", "Share"]}
          rows={hub.provinces.map((p) => [p.name, n(p.count), `${p.share}%`])}
        />
        <Csv file="suppliers_by_province.csv" />
      </Stat>

      <Stat
        id="capital"
        q="Which province has the largest companies by registered capital?"
        a={<>
          <strong>{capTop.name} leads with a median registered capital of THB {capTop.median_m} million</strong>{" "}
          ({capTop.n} registry-matched suppliers).{" "}
          {capBkk && <>Bangkok&apos;s median is THB {capBkk.median_m} million. </>}
          Heavy industry sits in the eastern provinces; Bangkok addresses are more often trading companies and
          small workshops.
        </>}
      >
        <Table
          head={["Province", "Companies", "Median registered capital"]}
          rows={hub.capital.map((c) => [c.name, n(c.n), `THB ${c.median_m}M`])}
        />
        <Csv file="registered_capital_by_province.csv" />
      </Stat>

      <Stat
        id="profit-by-age"
        q="Are older Thai companies more likely to be profitable?"
        a={<>
          Yes. <strong>{ageOld.profitable}% of suppliers registered {ageOld.label.toLowerCase()} ago reported a
          profit</strong> in their latest filed year, against {ageYoung.profitable}% of those under 10 years old.
        </>}
      >
        <Table
          head={["Company age", "Companies", "Reported a profit"]}
          rows={hub.age.map((a) => [a.label, n(a.n), `${a.profitable}%`])}
        />
        <Csv file="profitability_by_company_age.csv" />
      </Stat>

      <Stat
        id="website-revenue"
        q="Do Thai suppliers with a website earn more?"
        a={<>
          Registry-matched suppliers that list a website report a <strong>median annual revenue of THB{" "}
          {hub.web_rev.with.median_m} million</strong> ({n(hub.web_rev.with.n)} companies), {revRatio} times the THB{" "}
          {hub.web_rev.without.median_m} million of those without one ({n(hub.web_rev.without.n)} companies). This
          is a correlation: larger companies are more likely to run a website.
        </>}
      />

      <Stat
        id="rating-vs-size"
        q="Do bigger Thai suppliers have better Google ratings?"
        a={<>
          No. Average Google rating is almost flat across revenue bands, and slightly lower for the largest
          companies. A star rating says little about a supplier&apos;s size.
        </>}
      >
        <Table
          head={["Annual revenue", "Companies (5+ reviews)", "Average Google rating"]}
          rows={hub.rating.map((x) => [x.label, n(x.n), x.avg.toFixed(2)])}
        />
      </Stat>

      <Stat
        id="inactive"
        q="How many suppliers on Google Maps match a closed company in the registry?"
        a={<>
          Of {n(r.status_known)} matched suppliers with a registry status,{" "}
          <strong>{n(r.inactive)} ({r.inactive_pct}%) match a registry entry that is closed</strong>: liquidated,
          dissolved, struck off or bankrupt. Their Google Maps listings are still up. The match is by name, so
          some may be newer companies reusing an old name; we show a warning on those profiles. Check the 13-digit registration number before you pay
          a deposit.
        </>}
      />

      <Stat
        id="languages"
        q="Who reviews Thai factories on Google?"
        a={<>
          Of {n(hub.languages.total)} reviews we sampled, <strong>{hub.languages.th}% are written in Thai</strong>,{" "}
          {hub.languages.en}% in English, {hub.languages.ja}% in Japanese and {hub.languages.ko}% in Korean. Review
          text about Thai factories is written mostly by local staff, drivers and neighbours, not by overseas buyers.
        </>}
      />

      <section className="mb-10">
        <h2 className="text-xl md:text-2xl font-bold tracking-tight mb-2">More data</h2>
        <ul className="list-disc pl-5 space-y-1 leading-relaxed">
          <li>
            <a className="underline" href="/blog/thai-manufacturer-finances-by-industry-2026">
              Revenue, profit margin and capital of Thai manufacturers by industry
            </a>{" "}
            (<a className="underline" href="/report/industry_finances_2026-11.csv">CSV</a>)
          </li>
          <li><a className="underline" href="/best/industrial-estates">Industrial estates in Thailand, compared</a></li>
          <li><a className="underline" href="/trust-score">How the Trust Score is calculated</a></li>
        </ul>
      </section>

      <section id="method" className="mb-10 scroll-mt-20">
        <h2 className="text-xl md:text-2xl font-bold tracking-tight mb-2">Method and limits</h2>
        <ul className="list-disc pl-5 space-y-2 text-sm leading-relaxed text-[var(--muted)]">
          <li>
            The supplier list comes from public Google Maps business profiles, filtered to B2B companies
            (manufacturers, warehouses, logistics, industrial suppliers). It is not a census of Thai industry.
            Companies with no Google profile are missing.
          </li>
          <li>
            Registry figures use only suppliers whose Google business name matches the registered DBD company name
            exactly, once legal suffixes are removed. Fuzzy matches are excluded. Financials are from the latest
            year each company filed.
          </li>
          <li>Groups with fewer than 20 companies are not shown.</li>
          <li>
            Website checks were run once, on {w.checked_at}. A site that was down that day counts as an error even
            if it came back later.
          </li>
          <li>&quot;Has an email&quot; means an address was published on the company&apos;s Google profile or website.</li>
          <li>
            Found a mistake? <a className="underline" href="/contact">Tell us</a> and we will correct it and note
            the change here.
          </li>
        </ul>
      </section>

      <section className="mb-4">
        <h2 className="text-xl md:text-2xl font-bold tracking-tight mb-2">How to cite</h2>
        <p className="text-sm font-mono bg-slate-50 border border-[var(--border)] rounded-xl p-4 leading-relaxed">
          Thai Supply Hub ({hub.year}). Thailand factory and supplier statistics. {SITE}/data (updated {updated}).
        </p>
      </section>

      <AdSlot slot="data-end" />
      <BreadcrumbJsonLd items={[{ name: "Home", url: "/" }, { name: "Data", url: "/data" }]} />
      <FaqJsonLd faqs={FAQS} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dataset) }} />
    </div>
  );
}
