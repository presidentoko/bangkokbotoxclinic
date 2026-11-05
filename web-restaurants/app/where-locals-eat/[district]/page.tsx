import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { loadMasterDb, filterByDistrict, slugify } from "@/lib/data";
import { qualifyingDistricts, districtGapTable, localRows } from "@/lib/districtPages";
import { DistrictSplitPage, districtSplitMeta } from "@/components/DistrictSplitPage";

export const dynamic = "force-static";
export const dynamicParams = false;

async function ctx(slug: string) {
  const db = await loadMasterDb();
  const all = Array.from(new Set(Object.keys(db.district_counts).map((k) => k.split("/")[1])));
  const ok = qualifyingDistricts(db.restaurants, all, "locals");
  const name = ok.find((d) => slugify(d) === slug) ?? null;
  const gaps = districtGapTable(db.restaurants, all);
  return { db, ok, name, gaps };
}

export async function generateStaticParams() {
  const { ok } = await ctx("");
  return ok.map((d) => ({ district: slugify(d) }));
}

export async function generateMetadata({ params }: { params: Promise<{ district: string }> }): Promise<Metadata> {
  const { district } = await params;
  const { db, name } = await ctx(district);
  if (!name) return {};
  const m = districtSplitMeta("locals", name, localRows(filterByDistrict(db.restaurants, name)).length);
  const url = `/where-locals-eat/${district}`;
  return { ...m, alternates: { canonical: url }, openGraph: { ...m, url, type: "article" } };
}

export default async function Page({ params }: { params: Promise<{ district: string }> }) {
  const { district } = await params;
  const { db, name, gaps } = await ctx(district);
  if (!name) notFound();
  return <DistrictSplitPage kind="locals" district={name} slug={district} restaurants={filterByDistrict(db.restaurants, name)} gaps={gaps} />;
}
