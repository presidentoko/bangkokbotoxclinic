/**
 * OEM 생산 요청서의 선택지. 서버 검증과 폼 렌더가 **같은 배열**을 읽는다.
 *
 * 전부 객관식인 이유: 목표가 3분이고, 공장이 견적을 내려면 필요한 건 서술이
 * 아니라 수량·용량·예산대다. 자유 입력은 성분 태그와 메모 둘만 남겼다.
 *
 * 값(value)은 영문 고정이고 라벨만 로케일별로 바뀐다. 태국어를 값으로 쓰면
 * 나중에 집계·URL·CSV 에서 전부 깨진다 (비-ASCII 슬러그로 663 장이 200 OK
 * 상태로 죽은 전례가 있다).
 */

export type Opt = { value: string; th: string; en: string };

export const CATEGORIES: Opt[] = [
  { value: "cream", th: "ครีม / โลชั่น", en: "Cream / lotion" },
  { value: "serum", th: "เซรั่ม / เอสเซ้นส์", en: "Serum / essence" },
  { value: "sunscreen", th: "ครีมกันแดด", en: "Sunscreen" },
  { value: "cleansing", th: "คลีนซิ่ง / โฟมล้างหน้า", en: "Cleanser" },
  { value: "mask", th: "มาส์ก", en: "Mask" },
  { value: "soap", th: "สบู่", en: "Soap" },
  { value: "supplement_capsule", th: "อาหารเสริม — แคปซูล", en: "Supplement — capsule" },
  { value: "supplement_powder", th: "อาหารเสริม — ผง", en: "Supplement — powder" },
  { value: "supplement_jelly", th: "อาหารเสริม — เจลลี่", en: "Supplement — jelly" },
  { value: "other", th: "อื่น ๆ", en: "Other" },
];

export const VOLUMES: Opt[] = [
  { value: "15ml", th: "15 ml", en: "15 ml" },
  { value: "30ml", th: "30 ml", en: "30 ml" },
  { value: "50ml", th: "50 ml", en: "50 ml" },
  { value: "100ml", th: "100 ml", en: "100 ml" },
  { value: "other", th: "ขนาดอื่น", en: "Other size" },
  { value: "unsure", th: "ยังไม่แน่ใจ", en: "Not sure yet" },
];

/**
 * 수량 구간. 500 이 맨 앞에 있는 이유 — 태국 화장품 OEM 의 표준 MOQ 는
 * 1,000~3,000 이고, 첫 로트가 500 인 브랜드는 받아줄 공장을 찾는 것부터가
 * 일이다. 그 질문을 요청서 안에서 먼저 받아야 공장에 헛걸음을 시키지 않는다.
 */
export const QUANTITIES: Opt[] = [
  { value: "under_500", th: "น้อยกว่า 500 ชิ้น", en: "Under 500 units" },
  { value: "500", th: "500 ชิ้น", en: "500 units" },
  { value: "1000", th: "1,000 ชิ้น", en: "1,000 units" },
  { value: "3000", th: "3,000 ชิ้น", en: "3,000 units" },
  { value: "5000_plus", th: "5,000 ชิ้นขึ้นไป", en: "5,000+ units" },
  { value: "unsure", th: "ยังไม่แน่ใจ", en: "Not sure yet" },
];

export const BUDGETS: Opt[] = [
  { value: "under_30k", th: "ต่ำกว่า 30,000 บาท", en: "Under ฿30,000" },
  { value: "30k_100k", th: "30,000 – 100,000 บาท", en: "฿30,000 – 100,000" },
  { value: "100k_300k", th: "100,000 – 300,000 บาท", en: "฿100,000 – 300,000" },
  { value: "over_300k", th: "มากกว่า 300,000 บาท", en: "Over ฿300,000" },
  { value: "unsure", th: "ยังไม่แน่ใจ", en: "Not sure yet" },
];

export const PACKAGING: Opt[] = [
  { value: "factory_stock", th: "ใช้บรรจุภัณฑ์มาตรฐานของโรงงาน", en: "Factory's stock packaging" },
  { value: "custom", th: "ออกแบบบรรจุภัณฑ์เอง", en: "Custom packaging" },
  { value: "with_box", th: "ต้องการกล่องด้วย", en: "Include a box" },
  { value: "unsure", th: "ยังไม่แน่ใจ", en: "Not sure yet" },
];

/** 복수 선택. 대행이 필요한 항목 — 견적 총액을 크게 바꾸는 변수들이다. */
export const SERVICES: Opt[] = [
  { value: "fda", th: "จดแจ้ง อย.", en: "Thai FDA (อย.) notification" },
  { value: "halal", th: "ขอใบรับรองฮาลาล", en: "Halal certification" },
  { value: "label_design", th: "ออกแบบโลโก้ / ฉลาก", en: "Logo / label design" },
  { value: "formula_dev", th: "พัฒนาสูตรใหม่", en: "New formula development" },
];

export const LAUNCH: Opt[] = [
  { value: "1m", th: "ภายใน 1 เดือน", en: "Within 1 month" },
  { value: "3m", th: "ภายใน 3 เดือน", en: "Within 3 months" },
  { value: "6m", th: "ภายใน 6 เดือน", en: "Within 6 months" },
  { value: "unsure", th: "ยังไม่กำหนด", en: "No date yet" },
];

export const CHANNELS: Opt[] = [
  { value: "online_marketplace", th: "Shopee / Lazada / TikTok Shop", en: "Shopee / Lazada / TikTok Shop" },
  { value: "own_channel", th: "ช่องทางของตัวเอง (LINE / IG / เว็บ)", en: "Own channels (LINE / IG / web)" },
  { value: "offline", th: "ขายหน้าร้าน / ส่งร้าน", en: "Retail / wholesale" },
  { value: "export", th: "ส่งออกต่างประเทศ", en: "Export" },
  { value: "unsure", th: "ยังไม่แน่ใจ", en: "Not sure yet" },
];

/** 연락 수단 — 태국 OEM 영업은 LINE 으로 돌아간다. 이메일은 선택지 중 하나일 뿐. */
export const CONTACT_KINDS: Opt[] = [
  { value: "line", th: "LINE ID", en: "LINE ID" },
  { value: "phone", th: "เบอร์โทร", en: "Phone" },
  { value: "email", th: "อีเมล", en: "Email" },
];

export const MAX_INGREDIENTS = 240;
export const MAX_NOTE = 1200;
export const MAX_CONTACT = 120;
export const MAX_BRAND = 80;

export const values = (opts: Opt[]): string[] => opts.map((o) => o.value);

/** /oem/[vertical] 로 발행하는 카테고리 허브. 검색 수요가 있는 것만. */
export const VERTICALS = [
  {
    slug: "cream",
    category: "cream",
    th: { h1: "รับผลิตครีม สร้างแบรนด์ครีม", kw: "โรงงานผลิตครีม" },
    en: { h1: "Cream manufacturing (OEM)", kw: "cream factory Thailand" },
  },
  {
    slug: "serum",
    category: "serum",
    th: { h1: "รับผลิตเซรั่ม สร้างแบรนด์เซรั่ม", kw: "โรงงานผลิตเซรั่ม" },
    en: { h1: "Serum manufacturing (OEM)", kw: "serum factory Thailand" },
  },
  {
    slug: "supplement",
    category: "supplement_capsule",
    th: { h1: "รับผลิตอาหารเสริม สร้างแบรนด์อาหารเสริม", kw: "รับผลิตอาหารเสริม" },
    en: { h1: "Supplement manufacturing (OEM)", kw: "supplement factory Thailand" },
  },
  {
    slug: "sunscreen",
    category: "sunscreen",
    th: { h1: "รับผลิตครีมกันแดด", kw: "โรงงานผลิตครีมกันแดด" },
    en: { h1: "Sunscreen manufacturing (OEM)", kw: "sunscreen factory Thailand" },
  },
] as const;

export type Vertical = (typeof VERTICALS)[number];
