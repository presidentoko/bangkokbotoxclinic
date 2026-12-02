// 치과 가격 가이드 태국어판 문구 (2026-11-17, /th/prices).
//
// 숫자·그룹·출처는 전부 lib/dentalPriceGuide.ts 와 같은 데이터(data/dental_price_guide.json)
// 에서 나온다. 여기에는 문장만 있다 — 영어판 GUIDES 의 title/scope/caveat/faqs 를
// 1:1 로 옮겼고, 영어판에 없는 주장은 넣지 않는다(근거 없는 문구로 데인 적이 있다).
// 영어판 문장을 고치면 여기도 같이 고칠 것.
import {
  baht,
  type GuideConfig,
  type GuideGroup,
  type GuideProcedure,
  type GuideSlug,
} from "@/lib/dentalPriceGuide";

export type GuideTh = {
  /** H1 앞부분 / 카드 제목 */
  title: string;
  /** 브레드크럼·짧은 라벨 */
  short: string;
  unit: string;
  scope: string;
  caveat: string;
  /** 그룹 표 제목 "ราคาตาม…" */
  groupBy: string;
  faqs: (p: GuideProcedure, h: GuideGroup | null) => { q: string; a: string }[];
};

// 데이터의 그룹·하위 그룹 이름 → 태국어. 브랜드명·시스템명(Osstem, Zoom, Cool Light,
// Invisalign 등급명)은 고유명사라 그대로 둔다.
const GROUP_TH: Record<string, string> = {
  "Brand not stated": "ไม่ระบุแบรนด์",
  "At-home kit": "ชุดฟอกสีฟันที่บ้าน",
  "In-clinic": "ฟอกที่คลินิก (ไม่ระบุระบบ)",
  Laser: "เลเซอร์",
  "Ceramic / porcelain": "เซรามิก / พอร์ซเลน",
  Composite: "คอมโพสิต",
  "Material not stated": "ไม่ระบุวัสดุ",
};
const SUB_TH: Record<string, string> = {
  "with crown": "รวมครอบฟัน",
  "implant only": "เฉพาะรากเทียม",
  "single session": "ครั้งเดียว",
  bundle: "แพ็กเกจรวม",
  "per tooth": "ต่อซี่",
  "multi-tooth rate": "ราคาเมื่อทำหลายซี่",
};
export const groupTh = (g: string) => GROUP_TH[g] ?? g;
export const subTh = (s: string) => SUB_TH[s] ?? s;
/** "Osstem · รวมครอบฟัน" — invisalign 은 하위 그룹을 쓰지 않는다(영어판과 동일). */
export const groupLabelTh = (g: { group: string; sub: string }, procedure: string) =>
  g.sub && procedure !== "invisalign" ? `${groupTh(g.group)} · ${subTh(g.sub)}` : groupTh(g.group);

const range = (g: GuideGroup) => `${baht(g.min)}–${baht(g.max)}`;
const typical = (g: GuideGroup) =>
  g.median != null && g.p25 != null && g.p75 != null
    ? `ราคากลาง ${baht(g.median)} (ครึ่งหนึ่งอยู่ในช่วง ${baht(g.p25)}–${baht(g.p75)})`
    : range(g);
function med(p: GuideProcedure, group: string, sub?: string): number | null {
  const g = p.groups.find((x) => x.group === group && (sub === undefined || x.sub === sub));
  return g?.median ?? null;
}
const times = (a: number | null, b: number | null) => (a != null && b != null && b > 0 ? (a / b).toFixed(1) : null);

export const GUIDES_TH: Record<GuideSlug, GuideTh> = {
  "dental-implant-cost-bangkok": {
    title: "ราคารากฟันเทียมในกรุงเทพฯ",
    short: "รากฟันเทียม",
    unit: "ต่อซี่",
    scope: "แพ็กเกจรากฟันเทียม 1 ซี่ของคลินิกทันตกรรมในกรุงเทพฯ และปริมณฑล",
    caveat:
      "ราคาเป็นราคารากเทียม 1 ซี่ แพ็กเกจ 'รวมครอบฟัน' รวมตัวฟันที่มองเห็นด้านบนแล้ว ส่วนแพ็กเกจ 'เฉพาะรากเทียม' ไม่รวม จึงต้องจ่ายค่าครอบฟันแยก ไม่รวมการปลูกกระดูก ยกไซนัส และการถอนฟัน",
    groupBy: "ราคาตามแบรนด์",
    faqs: (p, h) => [
      {
        q: "รากฟันเทียมในกรุงเทพฯ ราคาเท่าไหร่?",
        a: h
          ? `จากแพ็กเกจรากเทียม 1 ซี่ ${p.n_packages} รายการ ของ ${p.n_clinics} คลินิกในกรุงเทพฯ และปริมณฑล รากเทียม ${groupTh(h.group)} รวมครอบฟันประกาศราคาไว้ ${range(h)} ${typical(h)}${(() => { const t = times(med(p, "Straumann", "with crown"), h.median); return t ? ` ส่วน Straumann (สวิตเซอร์แลนด์) รวมครอบฟันมีราคากลางสูงกว่าประมาณ ${t} เท่า` : ""; })()}`
          : `เราเปรียบเทียบแพ็กเกจรากเทียม 1 ซี่ ${p.n_packages} รายการ จาก ${p.n_clinics} คลินิกในกรุงเทพฯ และปริมณฑล`,
      },
      {
        q: "รากฟันเทียมแบรนด์ไหนถูกที่สุดในกรุงเทพฯ?",
        a: (() => {
          const ranked = p.groups.filter((x) => x.sub === "with crown" && x.median != null);
          if (ranked.length < 2) return "จำนวนรายการต่อแบรนด์ยังน้อยเกินกว่าจะสรุปได้ ตารางแสดงราคาต่ำสุดและสูงสุดของแต่ละแบรนด์";
          const lo = ranked[0];
          const hi = ranked[ranked.length - 1];
          return `ในบรรดาแบรนด์ที่มีรายการแบบรวมครอบฟันอย่างน้อย 3 รายการ ${groupTh(lo.group)} มีราคากลางต่ำที่สุด (${baht(lo.median!)}) และ ${groupTh(hi.group)} สูงที่สุด (${baht(hi.median!)}) ตารางแสดงราคาต่ำสุด ราคากลาง และราคาสูงสุดของทุกแบรนด์`;
        })(),
      },
      {
        q: "ราคารวมครอบฟันหรือยัง?",
        a: "เฉพาะแถว 'รวมครอบฟัน' เท่านั้น ราคา 'เฉพาะรากเทียม' ครอบคลุมแค่ตัวรากไทเทเนียมและการฝัง ค่าครอบฟันคิดแยก จึงควรเทียบราคาแบบเดียวกัน",
      },
      {
        q: "ราคาเหล่านี้มาจากไหน?",
        a: "จากราคาแพ็กเกจที่คลินิกประกาศบน HDmall ระหว่างเดือนพฤษภาคมถึงกรกฎาคม 2026 เป็นราคาที่ประกาศ ไม่ใช่ใบเสนอราคา ทันตแพทย์จะยืนยันราคาสุดท้ายหลังเอกซเรย์และตรวจช่องปาก",
      },
    ],
  },
  "teeth-whitening-cost-bangkok": {
    title: "ราคาฟอกสีฟันในกรุงเทพฯ",
    short: "ฟอกสีฟัน",
    unit: "ต่อครั้งหรือต่อชุด",
    scope: "แพ็กเกจฟอกสีฟันของคลินิกทันตกรรมในกรุงเทพฯ และปริมณฑล",
    caveat:
      "'ครั้งเดียว' คือการฟอกสีฟันที่คลินิก 1 ครั้ง แพ็กเกจ 'แพ็กเกจรวม' เพิ่มขูดหินปูน ขัดฟัน เคลือบฟลูออไรด์ หรือชุดฟอกที่บ้าน จึงราคาสูงกว่าและแยกแสดง",
    groupBy: "ราคาตามระบบ",
    faqs: (p, h) => [
      {
        q: "ฟอกสีฟันในกรุงเทพฯ ราคาเท่าไหร่?",
        a: h
          ? `จากแพ็กเกจฟอกสีฟัน ${p.n_packages} รายการ ของ ${p.n_clinics} คลินิกในกรุงเทพฯ และปริมณฑล การฟอกแบบ ${groupTh(h.group)} ที่คลินิก 1 ครั้งประกาศราคาไว้ ${range(h)} ${typical(h)}${(() => { const t = times(med(p, "Zoom", "single session"), h.median); return t ? ` ส่วน Zoom 1 ครั้งมีราคากลางสูงกว่าประมาณ ${t} เท่า` : ""; })()}`
          : `เราเปรียบเทียบแพ็กเกจฟอกสีฟัน ${p.n_packages} รายการ จาก ${p.n_clinics} คลินิกในกรุงเทพฯ และปริมณฑล`,
      },
      {
        q: "ฟอกสีฟันที่บ้านถูกกว่าที่คลินิกไหม?",
        a: (() => {
          const home = med(p, "At-home kit");
          const clinic = med(p, "Cool Light", "single session");
          if (home == null || clinic == null) return "จำนวนรายการยังน้อยเกินกว่าจะเปรียบเทียบได้";
          return `ราคากลางของชุดฟอกที่บ้านคือ ${baht(home)} เทียบกับ ${baht(clinic)} สำหรับ Cool Light ที่คลินิก 1 ครั้ง ${home < clinic * 0.9 ? "ชุดฟอกที่บ้านจึงถูกกว่า" : home > clinic * 1.1 ? "ชุดฟอกที่บ้านจึงแพงกว่า" : "จึงประหยัดได้ไม่มาก"}`;
        })(),
      },
      {
        q: "Cool Light กับ Zoom ต่างกันอย่างไร?",
        a: (() => {
          const t = times(med(p, "Zoom", "single session"), med(p, "Cool Light", "single session"));
          return `เป็นระบบฟอกสีฟันคนละระบบ ${t ? `ในรายการเหล่านี้ Zoom 1 ครั้งมีราคากลางประมาณ ${t} เท่าของ Cool Light 1 ครั้ง ` : ""}ควรถามคลินิกว่าส่วนต่างนั้นได้อะไรเพิ่ม`;
        })(),
      },
      {
        q: "ราคาเหล่านี้มาจากไหน?",
        a: "จากราคาแพ็กเกจที่คลินิกประกาศบน HDmall ระหว่างเดือนพฤษภาคมถึงกรกฎาคม 2026 เป็นราคาที่ประกาศ ผลเฉดสีฟันและการขูดหินปูนที่จำเป็นอาจทำให้ค่าใช้จ่ายสุดท้ายเปลี่ยนไป",
      },
    ],
  },
  "invisalign-cost-bangkok": {
    title: "ราคาจัดฟันใส Invisalign ในกรุงเทพฯ",
    short: "Invisalign",
    unit: "ต่อการรักษาเต็มคอร์ส ทั้งบนและล่าง",
    scope: "แพ็กเกจ Invisalign ทั้งฟันบนและล่างของคลินิกทันตกรรมในกรุงเทพฯ และปริมณฑล",
    caveat:
      "ราคาเป็นการรักษาเต็มคอร์สทั้งฟันบนและล่าง ระดับแพ็กเกจ (Express, Lite, Go, Essential, Moderate, Comprehensive) กำหนดจำนวนชิ้นอุปกรณ์และความซับซ้อนของเคสที่รักษาได้ ไม่รวมรีเทนเนอร์",
    groupBy: "ราคาตามระดับแพ็กเกจ",
    faqs: (p, h) => [
      {
        q: "Invisalign ในกรุงเทพฯ ราคาเท่าไหร่?",
        a: h
          ? `จากแพ็กเกจ Invisalign ${p.n_packages} รายการ ของ ${p.n_clinics} คลินิกในกรุงเทพฯ และปริมณฑล คอร์ส Comprehensive เต็มรูปแบบประกาศราคาไว้ ${range(h)} ${typical(h)} ระดับที่เบากว่าเริ่มต้นต่ำกว่านี้มาก`
          : `เราเปรียบเทียบแพ็กเกจ Invisalign ${p.n_packages} รายการ จาก ${p.n_clinics} คลินิกในกรุงเทพฯ และปริมณฑล`,
      },
      {
        q: "ควรเลือก Invisalign ระดับไหน?",
        a: "เป็นการตัดสินใจทางคลินิก: Express และ Lite เหมาะกับการแก้ไขเล็กน้อย Moderate และ Comprehensive เหมาะกับเคสที่ซับซ้อนกว่า ตารางราคาแสดงว่าแต่ละระดับราคาเท่าไหร่ ทันตแพทย์จัดฟันจะเป็นผู้ตัดสินว่าระดับไหนเหมาะกับคุณ",
      },
      {
        q: "Invisalign ในกรุงเทพฯ ถูกกว่าต่างประเทศไหม?",
        a: "หน้านี้เปรียบเทียบเฉพาะคลินิกในกรุงเทพฯ และปริมณฑลด้วยกัน จึงตอบไม่ได้ ถ้ามีใบเสนอราคาจากต่างประเทศ ควรเทียบระดับเดียวกันและจำนวนชิ้นเท่ากัน",
      },
      {
        q: "ราคาเหล่านี้มาจากไหน?",
        a: "จากราคาแพ็กเกจที่คลินิกประกาศบน HDmall ระหว่างเดือนพฤษภาคมถึงกรกฎาคม 2026 เป็นราคาที่ประกาศ ไม่ใช่ใบเสนอราคา",
      },
    ],
  },
  "veneers-cost-bangkok": {
    title: "ราคาวีเนียร์ในกรุงเทพฯ",
    short: "วีเนียร์",
    unit: "ต่อซี่",
    scope: "วีเนียร์ จากตารางราคาที่คลินิกเผยแพร่บนเว็บไซต์ของตัวเอง",
    caveat:
      "ราคาเป็นราคาต่อซี่ แถว 'ราคาเมื่อทำหลายซี่' เป็นราคาลดที่ใช้เฉพาะเมื่อทำหลายซี่ (ปกติ 6–8 ซี่ขึ้นไป) จึงแยกไว้ หากคลินิกประกาศเป็นช่วงราคา เราใช้ราคาต่ำสุดและแสดงช่วงราคาไว้ในรายการ",
    groupBy: "ราคาตามวัสดุ",
    faqs: (p, h) => [
      {
        q: "วีเนียร์ในกรุงเทพฯ ราคาเท่าไหร่?",
        a: h
          ? `จากราคาวีเนียร์ ${p.n_packages} รายการ ที่ ${p.n_clinics} คลินิกในกรุงเทพฯ และปริมณฑลเผยแพร่บนเว็บไซต์ของตัวเอง วีเนียร์เซรามิกหรือพอร์ซเลนประกาศราคาไว้ ${range(h)} ต่อซี่ ${typical(h)}`
          : `เราเปรียบเทียบราคาวีเนียร์ ${p.n_packages} รายการ จาก ${p.n_clinics} คลินิกในกรุงเทพฯ และปริมณฑล`,
      },
      {
        q: "วีเนียร์คอมโพสิตถูกกว่าพอร์ซเลนไหม?",
        a: (() => {
          const comp = med(p, "Composite", "per tooth");
          const cer = med(p, "Ceramic / porcelain", "per tooth");
          if (comp == null || cer == null) return "จำนวนรายการยังน้อยเกินกว่าจะเปรียบเทียบวัสดุทั้งสองได้";
          return `ใช่ ราคากลางของวีเนียร์คอมโพสิตคือ ${baht(comp)} ต่อซี่ เทียบกับ ${baht(cer)} สำหรับเซรามิกหรือพอร์ซเลน คอมโพสิตทำบนเก้าอี้ทำฟันโดยตรง ส่วนวีเนียร์เซรามิกทำในแล็บและมักอยู่ได้นานกว่า ควรถามทันตแพทย์ว่าแบบไหนเหมาะกับฟันของคุณ`;
        })(),
      },
      {
        q: "ทำหลายซี่พร้อมกันถูกกว่าไหม?",
        a: (() => {
          const bulk = med(p, "Ceramic / porcelain", "multi-tooth rate");
          const one = med(p, "Ceramic / porcelain", "per tooth");
          if (bulk == null || one == null) return "บางคลินิกประกาศราคาต่อซี่ที่ต่ำลงเมื่อทำ 6–8 ซี่ขึ้นไป ควรดูตารางราคาของแต่ละคลินิก";
          return `บางคลินิกประกาศราคาต่อซี่ที่ต่ำลงเมื่อทำ 6–8 ซี่ขึ้นไป: ราคากลาง ${baht(bulk)} ต่อซี่ เทียบกับ ${baht(one)} สำหรับวีเนียร์เซรามิก 1 ซี่`;
        })(),
      },
      {
        q: "ราคาเหล่านี้มาจากไหน?",
        a: "จากตารางราคาที่คลินิกเผยแพร่บนเว็บไซต์ของตัวเอง เก็บข้อมูลในเดือนสิงหาคม 2026 (พ.ศ. 2569) ทุกรายการมีลิงก์ไปยังหน้าที่มาของราคา เป็นราคาที่ประกาศ ไม่ใช่ใบเสนอราคา",
      },
    ],
  },
};

export const guideTh = (cfg: GuideConfig): GuideTh => GUIDES_TH[cfg.slug];

/** 영어판 sourceLabel 의 태국어판. */
export function sourceLabelTh(proc: GuideProcedure): string {
  return proc.source === "HDmall" ? "HDmall" : "เว็บไซต์ของคลินิกเอง";
}

/** 영어판 ladderSentence 의 태국어판 — 같은 계산. */
export function ladderSentenceTh(cfg: GuideConfig, proc: GuideProcedure): string | null {
  const g = proc.groups.filter((x) => x.median != null);
  if (g.length < 2) return null;
  const lo = g[0];
  const hi = g[g.length - 1];
  const t = hi.median! / lo.median!;
  if (!isFinite(t) || t < 1.2) return null;
  const label = (x: GuideGroup) => (x.sub && cfg.procedure !== "invisalign" ? `${groupTh(x.group)} (${subTh(x.sub)})` : groupTh(x.group));
  return `ในกลุ่มที่มีอย่างน้อย 3 รายการ ${label(hi)} มีราคากลางสูงที่สุด (${baht(hi.median!)}) ประมาณ ${t.toFixed(1)} เท่าของกลุ่มที่ต่ำที่สุด คือ ${label(lo)} (${baht(lo.median!)})`;
}

const TH_MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
/** 서기와 불기 둘 다: "12 สิงหาคม 2026 (พ.ศ. 2569)" — 2026-11-17 사용자 결정. */
export const dateLabelTh = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${TH_MONTHS[m - 1]} ${y} (พ.ศ. ${y + 543})`;
};
export const monthYearTh = (iso: string) => {
  const [y, m] = iso.split("-").map(Number);
  return `${TH_MONTHS[m - 1]} ${y} (พ.ศ. ${y + 543})`;
};
