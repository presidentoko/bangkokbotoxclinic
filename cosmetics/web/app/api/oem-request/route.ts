import { NextRequest, NextResponse } from "next/server";
import { addOemRequest, type OemRequest } from "@/lib/oem-requests";
import {
  CATEGORIES,
  VOLUMES,
  QUANTITIES,
  BUDGETS,
  PACKAGING,
  SERVICES,
  LAUNCH,
  CHANNELS,
  CONTACT_KINDS,
  MAX_BRAND,
  MAX_CONTACT,
  MAX_INGREDIENTS,
  MAX_NOTE,
  values,
  type Opt,
} from "@/lib/oem-config";

/**
 * OEM 생산 요청 접수.
 *
 * 인증이 없다. 플랜은 LINE 로그인이나 전화 OTP 를 걸어두었지만, 요청이 0 건인
 * 단계에서 그것은 지킬 것이 없는 자리에 마찰을 놓는 일이다. 대신 허니팟과
 * api/leads 가 쓰는 것과 같은 per-instance 레이트리밋을 쓴다. 연락처를 공장에
 * 넘기는 시점(= 브랜드가 공장을 고른 뒤)에 PDPA 동의를 받는 것이 먼저고,
 * 그건 사람이 중개하는 1 단계에서는 대화로 받는다.
 */

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 5;
const hits = new Map<string, { count: number; windowStart: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
    hits.set(ip, { count: 1, windowStart: now });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT_MAX;
}

const str = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max ? v.trim() : null;

const pick = (v: unknown, opts: Opt[]): string | null =>
  typeof v === "string" && values(opts).includes(v) ? v : null;

/**
 * 텔레그램 알림. 1 단계에서 이게 옥션의 전부다 — 요청이 들어오면 사람이
 * 공장에 LINE 으로 돌린다. 그래서 실패해도 요청 접수를 깨지 않는다:
 * 알림이 안 가는 것은 불편이고, 저장이 안 되는 것은 손실이다.
 *
 * Vercel 에 TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID 가 없으면 조용히 건너뛴다.
 */
async function notify(r: OemRequest, stored: boolean): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return;

  const label = (v: string, opts: { value: string; th: string }[]) =>
    opts.find((o) => o.value === v)?.th ?? v;

  const lines = [
    "🧪 คำขอผลิตใหม่ / 새 OEM 요청",
    // 저장이 실패하면 이 메시지가 유일한 기록이다. 그 사실을 메시지 안에
    // 적어 두지 않으면, 나중에 /admin 에 없는 요청을 보고 안 온 줄 안다.
    stored ? "" : "⚠️ KV 저장 실패 — 이 메시지가 유일한 기록이다",
    `brand: ${r.brand}`,
    `${label(r.category, CATEGORIES)} · ${r.volume} · ${label(r.quantity, QUANTITIES)}`,
    `งบ: ${label(r.budget, BUDGETS)}`,
    `บรรจุภัณฑ์: ${label(r.packaging, PACKAGING)}`,
    r.services.length
      ? `บริการ: ${r.services.map((s) => label(s, SERVICES)).join(", ")}`
      : "",
    `เปิดตัว: ${label(r.launch, LAUNCH)} · ขาย: ${label(r.channel, CHANNELS)}`,
    r.ingredients ? `ส่วนผสม: ${r.ingredients}` : "",
    r.note ? `memo: ${r.note}` : "",
    `ติดต่อ: ${r.contactKind} ${r.contact}`,
    `from ${r.source} (${r.locale})`,
  ].filter(Boolean);

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chat,
        text: lines.join("\n"),
        disable_web_page_preview: true,
      }),
    });
  } catch {
    /* 알림 실패는 접수 실패가 아니다 */
  }
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (isRateLimited(ip)) {
    return NextResponse.json({ error: "too many requests" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }
  const b = (body ?? {}) as Record<string, unknown>;

  // 허니팟 — 사람에게는 보이지 않는 필드. 채워져 있으면 봇이다. 200 을 주는
  // 이유: 400 을 주면 봇이 어느 필드가 문제인지 알아내서 다시 온다.
  if (typeof b.website === "string" && b.website.length > 0) {
    return NextResponse.json({ ok: true });
  }

  const brand = str(b.brand, MAX_BRAND);
  const category = pick(b.category, CATEGORIES);
  const volume = pick(b.volume, VOLUMES);
  const quantity = pick(b.quantity, QUANTITIES);
  const budget = pick(b.budget, BUDGETS);
  const packaging = pick(b.packaging, PACKAGING);
  const launch = pick(b.launch, LAUNCH);
  const channel = pick(b.channel, CHANNELS);
  const contactKind = pick(b.contactKind, CONTACT_KINDS);
  const contact = str(b.contact, MAX_CONTACT);

  const missing = Object.entries({
    brand,
    category,
    volume,
    quantity,
    budget,
    packaging,
    launch,
    channel,
    contactKind,
    contact,
  })
    .filter(([, v]) => v === null)
    .map(([k]) => k);
  if (missing.length) {
    return NextResponse.json({ error: "invalid fields", fields: missing }, { status: 400 });
  }

  const allowed = new Set(values(SERVICES));
  const services = Array.isArray(b.services)
    ? b.services.filter((s): s is string => typeof s === "string" && allowed.has(s)).slice(0, SERVICES.length)
    : [];

  const record: OemRequest = {
    brand: brand!,
    category: category!,
    volume: volume!,
    quantity: quantity!,
    budget: budget!,
    packaging: packaging!,
    launch: launch!,
    channel: channel!,
    services,
    ingredients: str(b.ingredients, MAX_INGREDIENTS) ?? "",
    note: str(b.note, MAX_NOTE) ?? "",
    contactKind: contactKind!,
    contact: contact!,
    source: str(b.source, 120) ?? "/oem",
    locale: str(b.locale, 8) ?? "th",
    ts: new Date().toISOString(),
  };

  const stored = await addOemRequest(record);
  await notify(record, stored);

  // 저장이 실패해도 ok 를 돌려준다 — 알림이 갔으면 사람이 요청을 받았고,
  // 요청자 입장에서는 접수된 것이 맞다. 저장 실패는 운영 쪽 문제이고
  // 텔레그램 메시지와 아래 플래그로 드러난다.
  return NextResponse.json({ ok: true, stored });
}
