import { NextRequest, NextResponse } from "next/server";
import { getHospital } from "@/lib/db";

// One hospital with its packages, for the in-browser /compare-hospitals view.
// On Cloudflare the same handler lives in cloudflare/worker.ts.
export async function GET(request: NextRequest) {
  const slug = (request.nextUrl.searchParams.get("slug") ?? "").slice(0, 200);
  const h = slug ? await getHospital(slug) : null;
  if (!h) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(h, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
