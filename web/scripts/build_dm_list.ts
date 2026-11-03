// 견적 경매에 초대할 클리닉 DM 명단 (2026-10-31).
// 보톡스 사이트에 실리는 클리닉 중 인스타 계정이 있는 곳을, 외국인 손님을 받을 만한 순서로 뽑는다.
// 실행: NEXT_PUBLIC_SITE_FOCUS=botox npx tsx --tsconfig tsconfig.json scripts/build_dm_list.ts
import fs from "node:fs";
import path from "node:path";
import { loadMasterDb } from "../lib/data";
import { applySiteFilter, getSiteConfig } from "../lib/site";
import table from "../data/clinic_instagram.json";
import searchedRaw from "../data/clinic_instagram_searched.json";

const csv = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""').replace(/\s+/g, " ").trim()}"`;

// 줄바꿈을 살린 셀 — DM 문구는 칸에서 그대로 복사해 붙인다.
const csvKeep = (v: string) => `"${v.replace(/"/g, '""')}"`;

// 첫 권유 DM. 약속은 사용자가 정한 것만 쓴다 (2026-11-02): 손님 소개 무료, 수수료 무료, 입찰은 빨리.
// "영원히 무료"라고는 쓰지 않는다 — 광고로 돈을 벌 계획이라 지금 시점의 사실만 말한다.
// 손님 연락처는 클리닉에 넘기지 않는다(우리가 연결) — 그래서 "직접 연락"이라고 쓰지 않는다.
function dmTh(name: string): string {
  return [
    `สวัสดีค่ะ ${name} 🙏`,
    ``,
    `เราคือ Bangkok Botox Clinic (bangkokbotoxclinic.com) เว็บจัดอันดับคลินิกความงามในกรุงเทพฯ จากรีวิว Google จริง`,
    ``,
    `ตอนนี้เราเปิดให้ลูกค้า (ทั้งต่างชาติและคนไทย) โพสต์สิ่งที่อยากทำ เช่น โบท็อกซ์ ฟิลเลอร์ ไฮฟู พร้อมงบประมาณ แล้วให้คลินิกเสนอราคาเข้ามา ลูกค้าเลือกคลินิกที่ถูกใจเอง`,
    ``,
    `✅ ส่งลูกค้าให้ฟรี ไม่มีค่าคอมมิชชั่น`,
    `✅ ไม่ต้องสมัครสมาชิก มีคำขอใหม่เราส่งลิงก์ให้ทาง DM นี้ กดแล้วใส่ราคาได้เลย`,
    `✅ ถ้าลูกค้าเลือกราคาของคลินิก เราจะแจ้งและเชื่อมต่อให้`,
    ``,
    `รบกวนตอบราคาให้เร็วที่สุดนะคะ คำขอจะปิดรับใน 48 ชั่วโมง`,
    ``,
    `สนใจเข้าร่วมไหมคะ? ตอบกลับมาได้เลยค่ะ`,
  ].join("\n");
}
function dmEn(name: string): string {
  return [
    `Hello ${name} 🙏`,
    ``,
    `We run Bangkok Botox Clinic (bangkokbotoxclinic.com), a directory that ranks Bangkok aesthetic clinics from real Google reviews.`,
    ``,
    `We're opening a quote request feature: customers (foreign visitors and Thais) post what they want, such as Botox, filler or HIFU, with their budget. Clinics send in a price and the customer picks.`,
    ``,
    `✅ Customer referrals are free, with no commission`,
    `✅ No sign-up. When a new request comes in we send you a link by DM; open it and enter your price`,
    `✅ If the customer picks your quote, we let you know and connect you`,
    ``,
    `Please reply with your price as fast as you can. Each request closes after 48 hours.`,
    ``,
    `Would you like to join? Just reply here.`,
  ].join("\n");
}

async function main() {
  const db = await loadMasterDb();
  const cfg = getSiteConfig();
  const site = applySiteFilter(db.clinics, cfg);
  const ig = table as Record<string, string>;
  const searched = searchedRaw as Record<string, { handle: string; confidence: string }>;
  // 이름 검색으로 찾은 계정: high 는 표에 이미 들어 있고, medium 만 여기서 따로 붙인다.
  const medium = (id: string) => (searched[id]?.confidence === "medium" ? searched[id].handle : "");
  const how = (id: string) => (searched[id] ? `search-${searched[id].confidence}` : "");

  const rows = site
    .map((c) => {
      const lb = c.language_breakdown;
      const total = lb.th + lb.en + lb.ko + lb.ja + lb.other;
      const foreign = total ? (lb.en + lb.ko + lb.ja) / total : 0;
      const botox = c.service_mentions.botox ?? 0;
      return { c, handle: ig[c.id] || medium(c.id), foreign, botox };
    })
    .filter((r) => r.handle && r.botox >= 3 && r.c.total_reviews >= 20)
    // 치과는 보톡스를 "언급"만 해도 걸려 들어온다 — 견적 경매 대상이 아니다.
    .filter((r) => !/dental|dentist|ทันต|จัดฟัน/i.test(r.c.name) && !/dent/i.test(r.c.primary_type));

  // 외국인 후기 비중이 높고, 보톡스를 실제로 하고, 평점이 좋은 곳 먼저.
  const score = (r: (typeof rows)[number]) =>
    r.foreign * 40 + Math.min(r.botox, 20) + r.c.trust_score * 0.3 + Math.min(Math.log10(r.c.total_reviews + 1), 4) * 3;
  rows.sort((a, b) => score(b) - score(a));

  // 같은 인스타 계정을 쓰는 지점들은 DM 한 번이면 된다 — 가장 앞선 지점만 남기고 지점 수를 적는다.
  const seen = new Map<string, { row: (typeof rows)[number]; branches: number }>();
  for (const r of rows) {
    const hit = seen.get(r.handle.toLowerCase());
    if (hit) hit.branches++;
    else seen.set(r.handle.toLowerCase(), { row: r, branches: 1 });
  }
  const uniq = [...seen.values()];

  const head = ["rank","clinic","district","instagram","dm_link","dm_th","dm_en","botox_mentions","foreign_review_pct","rating","reviews","phone","website","branches","ig_source","status","note"];
  const lines = [head.join(",")];
  uniq.forEach(({ row: r, branches }, i) => {
    lines.push([
      i + 1, r.c.display_name || r.c.name, r.c.district, "@" + r.handle, `https://ig.me/m/${r.handle}`,
      "§TH§", "§EN§",
      r.botox, Math.round(r.foreign * 100), r.c.rating, r.c.total_reviews, r.c.phone, r.c.website, branches, how(r.c.id), "", "",
    ].map((v) => (v === "§TH§" ? csvKeep(dmTh(r.c.display_name || r.c.name)) : v === "§EN§" ? csvKeep(dmEn(r.c.display_name || r.c.name)) : csv(v))).join(","));
  });
  const out = path.resolve(__dirname, "..", "dm_list.csv");
  fs.writeFileSync(out, "﻿" + lines.join("\n") + "\n", "utf-8");
  console.log(`site clinics ${site.length} · with IG ${site.filter((c) => ig[c.id]).length} · DM list ${uniq.length} accounts (${rows.length} clinics) → ${out}`);
}
main();
