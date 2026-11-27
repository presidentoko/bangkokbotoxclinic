// 무료 등재 신청 때 올라온 사진을 KV(photo:<id>:<n>)에서 내준다.
//
// 공개 조건: 승인돼 live:<id> 가 있을 때만. 아직 대기 중인 신청의 사진은
// 텔레그램 승인 화면(approve.ts)이 붙여 주는 서명(sig = approve 서명)이 있어야 보인다.
// 그래서 거절된 신청의 사진이 바깥에 새지 않는다.

import { MAX_PHOTOS, photoKey, verifyAction, type ListingEnv } from "../_lib/listings";

export const onRequestGet: PagesFunction<ListingEnv> = async (context) => {
  const env = context.env;
  const u = new URL(context.request.url);
  const id = u.searchParams.get("id") || "";
  const n = Number(u.searchParams.get("n"));
  const sig = u.searchParams.get("sig") || "";

  if (!env.LISTINGS) return new Response("Not configured", { status: 503 });
  if (!/^m-[a-z0-9-]{1,80}$/.test(id) || !Number.isInteger(n) || n < 0 || n >= MAX_PHOTOS) {
    return new Response("Not found", { status: 404 });
  }

  const isLive = !!(await env.LISTINGS.get(`live:${id}`));
  if (!isLive) {
    const ok = !!sig && !!env.APPROVE_SECRET && (await verifyAction(env.APPROVE_SECRET, id, "approve", sig));
    if (!ok) return new Response("Not found", { status: 404 });
  }

  const { value, metadata } = await env.LISTINGS.getWithMetadata<{ type?: string }>(photoKey(id, n), "arrayBuffer");
  if (!value) return new Response("Not found", { status: 404 });

  const type = metadata?.type && /^image\/(jpeg|png|webp)$/.test(metadata.type) ? metadata.type : "image/jpeg";
  return new Response(value, {
    headers: {
      "content-type": type,
      "x-content-type-options": "nosniff",
      "cache-control": isLive ? "public, max-age=86400" : "private, no-store",
    },
  });
};
