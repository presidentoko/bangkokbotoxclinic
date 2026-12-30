import type { NextRequest } from "next/server";
import targets from "@/data/legacy_clinic_targets.json";

/**
 * Place-id clinic URLs (`/clinic/0x…_0x…`) that 404ed in Search Console
 * (2026-12-04). middleware.ts rewrites them here; the destination is always the
 * English clinic page — on this site, or on the sister site that builds it.
 * Table: scripts/build-legacy-targets.ts. Unknown id → 404.
 */
export const dynamic = "force-dynamic";

// 308 도 CF 가 캐시하므로 잘못된 목적지를 오래 얼리지 않도록 1시간만.
const CACHE = "public, max-age=0, s-maxage=3600";
const TARGETS = targets as Record<string, string>;

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ lang: string; key: string }> }
): Promise<Response> {
  const { lang, key: raw } = await params;
  const key = (raw ?? "").replace(/\/+$/, "");
  const to = Object.hasOwn(TARGETS, key) ? TARGETS[key] : null;
  if (!to) return new Response("Not found", { status: 404, headers: { "Cache-Control": CACHE } });
  // /th keeps its language; /ko goes to the English page.
  const location = lang === "th" ? to.replace("/clinic/", "/th/clinic/") : to;
  return new Response(null, { status: 308, headers: { Location: location, "Cache-Control": CACHE } });
}
