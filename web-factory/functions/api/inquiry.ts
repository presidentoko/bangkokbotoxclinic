// 문의 폼 수신 → 텔레그램.
//
// ⚠️ 토큰을 이 파일에 적지 말 것.
// 2026-06-19 커밋(761f0b1)부터 봇 토큰이 `context.env.X || "리터럴"` 폴백 형태로
// 이 파일에 박힌 채 public GitHub 레포에 푸시됐고, 실제로 탈취당했다
// (봇 이름이 "BEST CASINO MINI-APP", description 이 크립토 광고로 변조된 것을 확인).
// 리터럴 폴백은 아래 "미설정이면 503" 가드까지 죽여서, 환경변수가 빠진 배포도
// 조용히 성공한 것처럼 보이게 만든다. 값은 Cloudflare Pages 환경변수에만 둔다.
import {
  guessCategories, MAX_PHOTO_BYTES, MAX_PHOTOS, MIN_PHOTOS, photoKey, photoPath, provinceSlug, safeUrl,
  signAction, slugify, sniffImage,
  type ListingRecord,
} from "../_lib/listings";

// 폼의 업종 칩 값 중 우리 카테고리 슬러그로 받아주는 것 (나머지는 버린다).
const ALLOWED_CATS = new Set([
  "food_mfg", "auto_parts", "electronics", "chemical", "plastic", "steel", "machining",
  "packaging", "rubber", "textile", "machinery", "logistics", "warehouse", "exporter",
]);
const listOf = (fd: FormData, k: string, max: number, each = 40) =>
  fd.getAll(k).map((v) => String(v).trim().slice(0, each)).filter(Boolean).slice(0, max);

interface Env {
  TELEGRAM_BOT_TOKEN: string;
  TELEGRAM_CHAT_ID: string;
  // 무료 등재 승인 흐름 (functions/_lib/listings.ts). 없으면 예전처럼 알림만 간다.
  LISTINGS?: KVNamespace;
  APPROVE_SECRET?: string;
}

// 무료 등재 폼(components/FreeListingForm.tsx)이 보낸 값을 KV 에 대기 상태로 저장하고
// 텔레그램에 달 승인·거절 링크를 돌려준다. 폼이 아니거나 필수값이 비면 null.
async function queueFreeListing(
  env: Env, fd: FormData, origin: string,
): Promise<{ approve: string; reject: string; id: string; photos: number; files: Uint8Array[] } | null> {
  if (!env.LISTINGS || !env.APPROVE_SECRET) return null;
  if (String(fd.get("_subject") ?? "") !== "Free listing request — supplier") return null;

  const f = (k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
  const company = f("company", 160);
  const phone = f("phone", 60);
  const products = f("products", 1200);
  const province = f("province", 80);
  if (company.length < 2 || !phone || !products) return null;

  let id = `m-${slugify(company)}`;
  if ((await env.LISTINGS.get(`pending:${id}`)) || (await env.LISTINGS.get(`live:${id}`))) {
    id = `${id}-${crypto.randomUUID().slice(0, 4)}`;
  }

  // 사진: 매직바이트가 jpeg/png/webp 이고 크기 제한 안인 것만, 순서대로 최대 6장.
  // 잘못된 파일은 조용히 건너뛴다 (신청 자체는 받는다).
  const photos: string[] = [];
  const files: Uint8Array[] = [];
  const pending60d = { expirationTtl: 60 * 60 * 24 * 60 };
  for (const v of fd.getAll("photos").slice(0, MAX_PHOTOS)) {
    if (typeof v === "string" || v.size === 0 || v.size > MAX_PHOTO_BYTES) continue;
    const buf = new Uint8Array(await v.arrayBuffer());
    const type = sniffImage(buf);
    if (!type) continue;
    const n = photos.length;
    await env.LISTINGS.put(photoKey(id, n), buf, { ...pending60d, metadata: { type } });
    photos.push(photoPath(id, n));
    files.push(buf);
  }

  const chosenCats = listOf(fd, "industry", 8).filter((c) => ALLOWED_CATS.has(c));
  const certs = [...listOf(fd, "cert", 15), f("cert_other", 160)].filter(Boolean).join(", ");
  const exportMarkets = [...listOf(fd, "export", 12), f("export_other", 80)].filter(Boolean);
  const address = f("address", 200);

  const rec: ListingRecord = {
    id,
    name: company,
    primary_type: f("business_type", 40) || "Manufacturer",
    address: [address, province, "Thailand"].filter(Boolean).join(", "),
    city: provinceSlug(province),
    city_label: province,
    phone,
    website: safeUrl(f("website", 300)),
    categories: [...new Set([...chosenCats, ...guessCategories(products, company)])],
    raw_categories: [],
    verified: false,
    dbd: null,
    supplier_about: products,
    certs: certs || undefined,
    oem_odm: f("oem_odm", 40) || undefined,
    photos: photos.length ? photos : undefined,
    line_id: f("line_id", 40) || undefined,
    year_established: f("year_established", 4).replace(/\D/g, "") || undefined,
    employees: f("employees", 20) || undefined,
    moq: f("moq", 120) || undefined,
    capacity: f("capacity", 120) || undefined,
    export_markets: exportMarkets.length ? exportMarkets : undefined,
    source: `supplier submission via /for-suppliers ${new Date().toISOString().slice(0, 10)}; DBD reg. no. ${f("dbd_reg_no", 40) || "not provided"} — verified stays false`,
    submitted_at: new Date().toISOString().slice(0, 10),
    _contact: { name: f("name", 120), email: f("email", 200) },
  };
  await env.LISTINGS.put(`pending:${id}`, JSON.stringify(rec), { expirationTtl: 60 * 60 * 24 * 60 });

  const link = async (a: "approve" | "reject") =>
    `${origin}/api/approve?id=${encodeURIComponent(id)}&a=${a}&sig=${await signAction(env.APPROVE_SECRET!, id, a)}`;
  return { approve: await link("approve"), reject: await link("reject"), id, photos: photos.length, files };
}

// 텔레그램은 메시지 4096자 제한. 필드별로 미리 자른다 (초과 시 sendMessage 가 400).
const LIMITS: Record<string, number> = {
  name: 120, company: 160, email: 200, phone: 60, country: 80,
  category: 80, volume: 80, message: 2000, _supplier_name: 200, suppliers: 600,
  _source_path: 300, _referrer: 300,
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const botToken = context.env.TELEGRAM_BOT_TOKEN;
  const chatId = context.env.TELEGRAM_CHAT_ID;

  if (!botToken || !chatId) {
    return json({ ok: false, error: "Messaging service not configured" }, 503);
  }

  // 같은 오리진에서 온 폼 제출만 받는다. 리드를 CPL 로 파는 파이프라서
  // 외부에서 긁어 쓰는 자동 제출을 막아야 한다. Origin 이 없는 요청
  // (일부 프라이버시 확장, 오래된 브라우저)은 Referer 로 한 번 더 본다.
  const site = new URL(context.request.url).origin;
  const origin = context.request.headers.get("Origin");
  const referer = context.request.headers.get("Referer");
  const sameSite = origin ? origin === site : referer ? referer.startsWith(site) : false;
  if (!sameSite) {
    return json({ ok: false, error: "Forbidden" }, 403);
  }

  let fd: FormData;
  try {
    fd = await context.request.formData();
  } catch {
    return json({ ok: false, error: "Bad request" }, 400);
  }

  const get = (k: string) => String(fd.get(k) ?? "").trim().slice(0, LIMITS[k] ?? 200);

  // 허니팟. RfqForm / LeadMagnetCta 가 화면에 안 보이는 _gotcha 를 렌더하는데
  // 서버가 그걸 읽은 적이 없어서 지금까지 순수 장식이었다. 사람은 못 채우고
  // 모든 input 을 채우는 봇만 채운다 → 값이 있으면 조용히 성공으로 응답한다
  // (에러를 주면 봇이 우회를 학습한다).
  if (String(fd.get("_gotcha") ?? "").trim()) {
    return json({ ok: true });
  }

  const name         = get("name");
  const company      = get("company");
  const email        = get("email");
  const phone        = get("phone");
  const country      = get("country");
  const category     = get("category");
  const volume       = get("volume");
  const message      = get("message");
  const locale       = get("_locale") || "en";
  const supplierName = get("_supplier_name");
  const supplierUrl  = get("_supplier_url");
  const suppliers    = get("suppliers");
  const sourcePath   = get("_source_path");
  const inboundRef   = get("_referrer");

  // 시험·스팸 문의는 텔레그램으로 보내지 않고 조용히 200 으로 버린다 (2026-12-12:
  // example.com 이메일로 "validation test" 가 반복 전송돼 알림이 72통 쌓임).
  // 에러를 주면 자동 전송기가 우회를 학습하니 성공처럼 응답한다.
  {
    const mail = email.toLowerCase();
    const domain = mail.split("@")[1] ?? "";
    const blockedDomain = /(^|\.)(example\.(com|org|net)|test\.com|mailinator\.com|yopmail\.com)$/.test(domain);
    const blockedMsg = /^\s*(test|testing|asdf+|qwer+|validation test|test message|tes+t)\W*$/i.test(message)
      || /validation test/i.test(message);
    if (name.length < 2 || blockedDomain || blockedMsg) {
      return json({ ok: true });
    }
  }

  // 이메일 또는 전화 중 하나면 된다. 태국 SME 바이어는 업무 이메일보다 전화·LINE 을
  // 쓰는데, 예전에는 이메일이 필수라 태국어 폼에서 그 사람들이 그냥 떠났다.
  if (!name || (!email && !phone) || !message) {
    return json({ ok: false, error: "Missing required fields" }, 400);
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return json({ ok: false, error: "Invalid email address" }, 400);
  }

  // 무료 등재는 사진 MIN_PHOTOS 장 이상 필수 (2026-12-01). 폼이 먼저 막지만,
  // 캐시된 옛 폼이나 깨진 파일만 올린 경우를 여기서 한 번 더 막는다.
  if (String(fd.get("_subject") ?? "") === "Free listing request — supplier") {
    let ok = 0;
    for (const v of fd.getAll("photos").slice(0, MAX_PHOTOS)) {
      if (typeof v !== "string" && v.size > 0 && v.size <= MAX_PHOTO_BYTES
          && sniffImage(new Uint8Array(await v.slice(0, 16).arrayBuffer()))) ok++;
    }
    if (ok < MIN_PHOTOS) {
      return json({ ok: false, error: `Please add at least ${MIN_PHOTOS} photos (JPG or PNG)` }, 400);
    }
  }

  let queued: Awaited<ReturnType<typeof queueFreeListing>> = null;
  try {
    queued = await queueFreeListing(context.env, fd, site);
  } catch (err) {
    console.error("queueFreeListing failed", err);
    queued = null; // 대기열 저장이 실패해도 알림은 반드시 간다
  }

  const lines = [
    `🔔 New Inquiry — ThaiSupplyHub`,
    ``,
    supplierName ? `🏭 Supplier: ${supplierName}` : suppliers ? `📋 Bulk RFQ: ${suppliers}` : `📋 General Inquiry`,
    // 폼은 _supplier_url 을 보내는데 예전 버전이 읽지 않아, 어느 리스팅에서 온
    // 문의인지 링크가 통째로 버려지고 있었다. 응대할 때 가장 먼저 필요한 정보다.
    supplierUrl && `🔗 ${supplierUrl}`,
    ``,
    `👤 ${name}`,
    company  && `🏢 ${company}`,
    email    && `📧 ${email}`,
    phone    && `📱 ${phone}`,
    country  && `🌍 ${country}`,
    category && `📦 ${category}`,
    volume   && `📊 ${volume}`,
    locale !== "en" && `🌐 ${locale.toUpperCase()}`,
    // 리드 출처 — 어느 페이지가 문의를 만들었는지. 응대보다 투자 판단에 쓰인다.
    sourcePath && `📍 From: ${sourcePath}`,
    inboundRef && `↩️ Via: ${inboundRef}`,
    ``,
    `💬 Message:`,
    message,
    ``,
    `via thaisupplyhub.com`,
    queued && ``,
    queued && `📷 Photos: ${queued.photos} (shown on the confirm page)`,
    queued && `✅ Approve (opens a confirm page):`,
    queued && queued.approve,
    queued && `❌ Reject:`,
    queued && queued.reject,
  ].filter((x) => x !== false && x !== null && x !== undefined).join("\n");

  const res = await fetch(
    `https://api.telegram.org/bot${botToken}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: lines }),
    }
  );

  if (!res.ok) {
    const err = await res.text().catch(() => "Unknown");
    return json({ ok: false, error: err }, 500);
  }

  // 사진을 텔레그램에도 앨범으로 보낸다 — 승인 페이지를 열기 전에 채팅에서 바로 보이게.
  // 실패해도 신청은 이미 저장됐으니 결과에 영향을 주지 않는다.
  if (queued?.files.length) {
    try {
      const album = new FormData();
      album.set("chat_id", chatId);
      album.set("media", JSON.stringify(queued.files.map((_, i) => ({
        type: "photo", media: `attach://p${i}`,
        ...(i === 0 ? { caption: `📷 ${company || queued.id}` } : {}),
      }))));
      queued.files.forEach((b, i) => album.set(`p${i}`, new Blob([b]), `p${i}.jpg`));
      const r = await fetch(`https://api.telegram.org/bot${botToken}/sendMediaGroup`, { method: "POST", body: album });
      if (!r.ok) console.error("sendMediaGroup", r.status, await r.text().catch(() => ""));
    } catch (err) {
      console.error("sendMediaGroup failed", err);
    }
  }

  return json({ ok: true });
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
