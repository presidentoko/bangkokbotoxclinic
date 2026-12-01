// 텔레그램 알림의 승인·거절 링크가 오는 곳. 설계와 보안 이유는 functions/_lib/listings.ts 참고.
//
// GET  = 확인 화면만 (상태를 바꾸지 않는다 — 텔레그램 링크 미리보기가 GET 을 날린다)
// POST = 실제 승인/거절. 같은 오리진에서 온 폼 제출만 받는다.

import {
  confirmPage, esc, MAX_PHOTOS, photoKey, safeUrl, signAction, verifyAction,
  type Action, type ListingEnv, type ListingRecord,
} from "../_lib/listings";

// 대기 중 사진은 60일 TTL 로 저장돼 있다. 승인하면 TTL 없이 다시 써서 영구 보관,
// 거절하면 지운다.
async function keepPhotos(kv: KVNamespace, id: string) {
  for (let n = 0; n < MAX_PHOTOS; n++) {
    const { value, metadata } = await kv.getWithMetadata(photoKey(id, n), "arrayBuffer");
    if (!value) break;
    await kv.put(photoKey(id, n), value, { metadata: metadata ?? undefined });
  }
}
async function dropPhotos(kv: KVNamespace, id: string) {
  for (let n = 0; n < MAX_PHOTOS; n++) await kv.delete(photoKey(id, n));
}

const html = (body: string, status = 200) =>
  new Response(body, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" },
  });

function parse(env: ListingEnv, id: string, action: string, sig: string) {
  if (!env.LISTINGS || !env.APPROVE_SECRET) return "not-configured";
  if (action !== "approve" && action !== "reject") return "bad";
  if (!/^m-[a-z0-9-]{1,80}$/.test(id) || !sig) return "bad";
  return null;
}

export const onRequestGet: PagesFunction<ListingEnv> = async (context) => {
  const env = context.env;
  const u = new URL(context.request.url);
  const id = u.searchParams.get("id") || "";
  const action = u.searchParams.get("a") || "";
  const sig = u.searchParams.get("sig") || "";

  const bad = parse(env, id, action, sig);
  if (bad === "not-configured") return html(confirmPage("Not configured", `<p>Approval is not configured.</p>`), 503);
  if (bad) return html(confirmPage("Invalid link", `<p>This link is not valid.</p>`), 400);
  if (!(await verifyAction(env.APPROVE_SECRET!, id, action as Action, sig))) {
    return html(confirmPage("Invalid link", `<p>This link is not valid.</p>`), 403);
  }

  const live = await env.LISTINGS!.get(`live:${id}`);
  if (live) {
    return html(confirmPage("Already live", `<h1>Already live</h1><p><a href="/supplier/${esc(id)}">/supplier/${esc(id)}</a></p>`));
  }
  const raw = await env.LISTINGS!.get(`pending:${id}`);
  if (!raw) {
    return html(confirmPage("Not found", `<h1>Nothing pending</h1><p>This request was already handled, or it expired.</p>`), 404);
  }
  const r = JSON.parse(raw) as ListingRecord;
  const site = safeUrl(r.website);
  const verb = action === "approve" ? "Approve and publish" : "Reject";
  // 대기 중 사진은 approve 서명이 있어야 보인다 (listing-photo.ts).
  const viewSig = await signAction(env.APPROVE_SECRET!, id, "approve");
  const photos = (r.photos || []).map((p) => `${p}&sig=${viewSig}`);
  const extra: [string, string | undefined][] = [
    ["Type", r.primary_type], ["Address", r.address], ["LINE", r.line_id], ["OEM / ODM", r.oem_odm],
    ["MOQ", r.moq], ["Capacity", r.capacity], ["Exports", r.export_markets?.join(", ")],
    ["Established", r.year_established], ["Employees", r.employees],
  ];

  return html(confirmPage(`${verb} — ${r.name}`, `
    <h1>${esc(verb)}</h1>
    ${photos.length ? `<div class="gal">${photos.map((p) => `<a href="${esc(p)}" target="_blank" rel="noopener"><img src="${esc(p)}" alt=""></a>`).join("")}</div>` : `<p class="note">No photos.</p>`}
    <div class="card">
      <dl>
        <dt>Company</dt><dd><b>${esc(r.name)}</b></dd>
        <dt>Province</dt><dd>${esc(r.city_label)}</dd>
        <dt>Phone</dt><dd>${esc(r.phone)}</dd>
        <dt>Website</dt><dd>${site ? `<a href="${esc(site)}" rel="nofollow noopener" target="_blank">${esc(site)}</a>` : "—"}</dd>
        <dt>Makes</dt><dd>${esc(r.supplier_about)}</dd>
        <dt>Categories</dt><dd>${esc((r.categories || []).join(", "))}</dd>
        ${r.certs ? `<dt>Certifications</dt><dd>${esc(r.certs)}</dd>` : ""}
        ${extra.filter(([, v]) => v).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}
        <dt>Contact</dt><dd>${esc(r._contact?.name || "")} ${esc(r._contact?.email || "")}</dd>
      </dl>
    </div>
    <p class="note">${action === "approve"
      ? "Publishing makes /supplier/" + esc(id) + " live immediately, with no Verified badge."
      : "Rejecting deletes the request."}</p>
    <form method="POST" action="/api/approve">
      <input type="hidden" name="id" value="${esc(id)}">
      <input type="hidden" name="a" value="${esc(action)}">
      <input type="hidden" name="sig" value="${esc(sig)}">
      <button class="btn ${action === "approve" ? "p" : "danger"}" type="submit">${esc(verb)}</button>
    </form>
    <a class="btn s" href="/" style="margin-left:8px">Cancel</a>`));
};

export const onRequestPost: PagesFunction<ListingEnv> = async (context) => {
  const env = context.env;
  const site = new URL(context.request.url).origin;
  const origin = context.request.headers.get("Origin");
  const referer = context.request.headers.get("Referer");
  const same = origin ? origin === site : referer ? referer.startsWith(site) : false;
  if (!same) return html(confirmPage("Forbidden", `<p>Forbidden.</p>`), 403);

  let fd: FormData;
  try { fd = await context.request.formData(); } catch { return html(confirmPage("Bad request", `<p>Bad request.</p>`), 400); }
  const id = String(fd.get("id") ?? "");
  const action = String(fd.get("a") ?? "");
  const sig = String(fd.get("sig") ?? "");

  const bad = parse(env, id, action, sig);
  if (bad === "not-configured") return html(confirmPage("Not configured", `<p>Approval is not configured.</p>`), 503);
  if (bad) return html(confirmPage("Invalid", `<p>Invalid request.</p>`), 400);
  if (!(await verifyAction(env.APPROVE_SECRET!, id, action as Action, sig))) {
    return html(confirmPage("Invalid", `<p>Invalid request.</p>`), 403);
  }

  const raw = await env.LISTINGS!.get(`pending:${id}`);
  if (!raw) {
    const live = await env.LISTINGS!.get(`live:${id}`);
    return html(confirmPage("Done", live
      ? `<h1>Already live</h1><p><a href="/supplier/${esc(id)}">/supplier/${esc(id)}</a></p>`
      : `<h1>Nothing pending</h1><p>Already handled, or expired.</p>`));
  }

  if (action === "reject") {
    await env.LISTINGS!.delete(`pending:${id}`);
    await dropPhotos(env.LISTINGS!, id);
    return html(confirmPage("Rejected", `<h1>Rejected</h1><p>The request was deleted.</p>`));
  }

  const rec = JSON.parse(raw) as ListingRecord;
  rec._approved_at = new Date().toISOString();
  await keepPhotos(env.LISTINGS!, id);
  await env.LISTINGS!.put(`live:${id}`, JSON.stringify(rec));
  await env.LISTINGS!.delete(`pending:${id}`);
  // 승인한 공급사에게 배지를 부탁하는 메시지를 바로 복사해 보낼 수 있게 한다.
  // 2026-12-01 GSC 진단: 사이트에 부족한 건 외부 링크다. 등재해 준 회사가 자기 홈페이지에
  // 링크를 다는 게 가장 자연스러운 첫 링크다 (components/EmbedBadgeCTA.tsx 와 같은 배지).
  const pageUrl = `${site}/supplier/${id}`;
  const snippet = `<a href="${pageUrl}" target="_blank" rel="noopener"><img src="${site}/badge/listed.svg" width="220" height="64" alt="Listed on Thai Supply Hub" /></a>`;
  const ask = [
    `สวัสดีครับ หน้าบริษัทของคุณเปิดแล้ว: ${pageUrl}`,
    `ถ้าสะดวก ช่วยติดป้ายนี้บนเว็บไซต์ของบริษัท เพื่อให้ผู้ซื้อต่างประเทศมั่นใจและหาคุณเจอได้ง่ายขึ้น:`,
    snippet,
    ``,
    `Your company page is live: ${pageUrl}`,
    `If you can, please add this badge to your website so overseas buyers can find and trust your listing:`,
    snippet,
  ].join("\n");
  return html(confirmPage("Published", `
    <h1>Published</h1>
    <p><a class="btn p" href="/supplier/${esc(id)}">Open /supplier/${esc(id)}</a></p>
    <p class="note">It is live now. The next regular site build also adds it to the category and city lists.</p>
    <h2 style="margin-top:24px;font-size:16px">Send this to the supplier (LINE or email)</h2>
    <p class="note">Contact: ${esc(rec._contact?.name || "")} ${esc(rec._contact?.email || "")} · ${esc(rec.phone || "")}${rec.line_id ? ` · LINE ${esc(rec.line_id)}` : ""}</p>
    <textarea readonly onclick="this.select()" style="width:100%;height:220px;font:13px/1.5 monospace;padding:8px">${esc(ask)}</textarea>`));
};
