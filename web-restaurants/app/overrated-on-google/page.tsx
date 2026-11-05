import Link from "next/link";
import type { Metadata } from "next";
import { loadMasterDb, slugify } from "@/lib/data";
import { districtGapTable, qualifyingDistricts } from "@/lib/districtPages";

export const dynamic = "force-static";

export async function generateMetadata(): Promise<Metadata> {
  const db = await loadMasterDb();
  const all = Array.from(new Set(Object.keys(db.district_counts).map((k) => k.split("/")[1])));
  const n = districtGapTable(db.restaurants, all).length;
  const title = `Which Bangkok neighbourhoods does Google over-rate? ${n} compared against Wongnai`;
  const description = `Google vs Wongnai (Thailand's own review site) in ${n} Bangkok and Pattaya neighbourhoods: where Google is most generous, and how many restaurants split significantly.`;
  return { title, description, alternates: { canonical: "/overrated-on-google" }, openGraph: { title, description, url: "/overrated-on-google", type: "article" } };
}

export default async function Page() {
  const db = await loadMasterDb();
  const all = Array.from(new Set(Object.keys(db.district_counts).map((k) => k.split("/")[1])));
  const gaps = districtGapTable(db.restaurants, all);
  const over = new Set(qualifyingDistricts(db.restaurants, all, "overrated"));
  const locals = new Set(qualifyingDistricts(db.restaurants, all, "locals"));
  const pairs = gaps.reduce((a, g) => a + g.pairs, 0);
  const city = gaps.reduce((a, g) => a + g.meanGap * g.pairs, 0) / Math.max(1, pairs);
  const top = gaps[0];
  const bottom = gaps[gaps.length - 1];
  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-3">Which neighbourhoods does Google over-rate?</h1>
      {top && bottom && (
        <p className="text-[var(--muted)] mb-6 max-w-2xl">
          We compared Google ratings with Wongnai, Thailand&apos;s own review platform, for {pairs.toLocaleString("en-US")} restaurants rated by 30+ people on both.
          Overall Google averages {Math.abs(city).toFixed(2)}★ {city >= 0 ? "higher" : "lower"}. The widest gap is in{" "}
          <b className="text-[var(--fg)]">{top.name}</b> ({top.meanGap >= 0 ? "+" : ""}{top.meanGap.toFixed(2)}★, {top.pairs} restaurants); the narrowest is in{" "}
          <b className="text-[var(--fg)]">{bottom.name}</b> ({bottom.meanGap >= 0 ? "+" : ""}{bottom.meanGap.toFixed(2)}★, {bottom.pairs} restaurants).
          Only neighbourhoods with 8+ comparable restaurants are listed.
        </p>
      )}
      <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-white">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-[var(--muted)]">
            <tr>
              <th className="p-3">Neighbourhood</th>
              <th className="p-3">Google minus Wongnai</th>
              <th className="p-3">Restaurants compared</th>
              <th className="p-3">Clear splits</th>
              <th className="p-3">Foreign-language reviews</th>
              <th className="p-3">Lists</th>
            </tr>
          </thead>
          <tbody>
            {gaps.map((g) => {
              const slug = slugify(g.name);
              return (
                <tr key={g.name} className="border-t border-[var(--border)]">
                  <td className="p-3 font-semibold">{g.name}</td>
                  <td className="p-3">{g.meanGap >= 0 ? "+" : ""}{g.meanGap.toFixed(2)}★</td>
                  <td className="p-3">{g.pairs}</td>
                  <td className="p-3">{g.flagged}</td>
                  <td className="p-3">{g.foreignMedian != null ? `${Math.round(g.foreignMedian * 100)}% (median)` : "—"}</td>
                  <td className="p-3 whitespace-nowrap">
                    {over.has(g.name) && <Link prefetch={false} className="underline mr-3" href={`/overrated-on-google/${slug}`}>Over-rated</Link>}
                    {locals.has(g.name) && <Link prefetch={false} className="underline" href={`/where-locals-eat/${slug}`}>Locals</Link>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-6 text-sm text-[var(--muted)]">
        A positive gap means Google reviewers, a mix of tourists and residents, score restaurants higher than Thai diners on Wongnai. It is a reason to look
        closer, not proof that a place is bad. <Link prefetch={false} className="underline" href="/insights/google-vs-wongnai">How we compare the two scores</Link>.
      </p>
    </div>
  );
}
