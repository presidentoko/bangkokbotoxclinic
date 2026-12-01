"use client";

// 무료 등재 신청 폼.
//
// 왜 생겼나 (2026-10-02): 욕실가구 OEM 공장이 메일로 "무료 등재를 어디서 신청하나"
// 라고 물었다. FAQ 와 /about 은 이 페이지로 보내는데 유료 상품만 있었다.
//
// 2026-11-26 개편: 신청이 몰리는데 폼이 텍스트 칸뿐이라 페이지가 빈약하게 나왔다.
//   - 사진 최대 6장. 브라우저에서 1600px JPEG 로 줄여 보낸다 (폰 사진 5~10MB 그대로면
//     업로드가 느리고 KV 값 한도에 걸린다). 첫 장이 대표 사진.
//   - 업종·인증·수출국은 칩으로 고르게 했다. 손님은 덜 쓰고, 페이지는 태그로 깔끔하게 나온다.
//   - 영어·태국어 라벨 병기 (locale 로 주 언어만 바꾼다).
// 서버(functions/api/inquiry.ts)가 KV 에 대기 저장 → 텔레그램 승인 → 즉시 공개.
// DBD 번호는 Verified 배지의 유일한 근거라서 묻지만 필수는 아니다.

import { useMemo, useRef, useState } from "react";
import { PROVINCE_TH } from "@/lib/thaiNames";

const ENDPOINT = "/api/inquiry";
const MAX_PHOTOS = 6;
export const MIN_PHOTOS = 2;
const MAX_SIDE = 1600;

type L = "en" | "th";
type Status = "idle" | "submitting" | "success" | "error";
type Pic = { blob: Blob; url: string };

// [value, English, Thai]
const INDUSTRIES: [string, string, string][] = [
  ["food_mfg", "Food & beverage", "อาหารและเครื่องดื่ม"],
  ["auto_parts", "Auto parts", "ชิ้นส่วนยานยนต์"],
  ["electronics", "Electronics", "อิเล็กทรอนิกส์"],
  ["plastic", "Plastics", "พลาสติก"],
  ["steel", "Metal & steel", "โลหะและเหล็ก"],
  ["machining", "Machining / CNC", "งานกลึง / CNC"],
  ["machinery", "Machinery", "เครื่องจักร"],
  ["chemical", "Chemicals & coatings", "เคมีภัณฑ์และสี"],
  ["rubber", "Rubber", "ยาง"],
  ["textile", "Textile & garment", "สิ่งทอและเสื้อผ้า"],
  ["packaging", "Packaging", "บรรจุภัณฑ์"],
  ["logistics", "Logistics", "โลจิสติกส์"],
  ["warehouse", "Warehouse", "คลังสินค้า"],
];
const BUSINESS: [string, string, string][] = [
  ["Manufacturer", "Manufacturer", "ผู้ผลิต / โรงงาน"],
  ["Exporter", "Exporter / trading", "ผู้ส่งออก / เทรดดิ้ง"],
  ["Logistics provider", "Logistics / warehouse", "โลจิสติกส์ / คลังสินค้า"],
];
const OEM: [string, string, string][] = [
  ["OEM", "OEM", "รับผลิต OEM"],
  ["ODM", "ODM", "ออกแบบและผลิต ODM"],
  ["OEM and ODM", "OEM + ODM", "ทั้ง OEM และ ODM"],
  ["Own brand only", "Own brand only", "แบรนด์ตัวเองเท่านั้น"],
];
const CERTS = ["ISO 9001", "ISO 14001", "IATF 16949", "GMP", "HACCP", "Halal", "FSSC 22000", "BRCGS", "Thai FDA (อย.)", "TIS (มอก.)", "Organic"];
const EXPORTS: [string, string][] = [
  ["Domestic only", "ในประเทศเท่านั้น"], ["ASEAN", "อาเซียน"], ["China", "จีน"], ["Japan", "ญี่ปุ่น"],
  ["Korea", "เกาหลี"], ["USA", "สหรัฐฯ"], ["EU", "ยุโรป"], ["UK", "อังกฤษ"],
  ["Middle East", "ตะวันออกกลาง"], ["Australia", "ออสเตรเลีย"], ["India", "อินเดีย"],
];
const EMPLOYEES = ["1–10", "11–50", "51–200", "201–500", "500+"];

const T = {
  en: {
    title: "Request a free listing", sub: "ลงรายชื่อฟรี",
    intro: "For Thai manufacturers, exporters, warehouses and logistics providers. No charge, now or later. The more you fill in, the better your page looks to buyers — but only the starred fields are required.",
    s1: "Company", s2: "What you make", s3: "Photos (required)", s4: "Contact",
    company: "Company name, as registered", dbd: "DBD registration number", dbdHint: "13 digits. Optional — needed for the Verified badge.",
    province: "Province", provincePh: "Select province…", address: "District, industrial estate or address", year: "Year established", employees: "Employees", select: "Select…",
    btype: "Business type", industry: "Industry", industryHint: "Pick all that apply.",
    products: "Main products and what you can make", productsPh: "e.g. Bathroom vanities and mirror cabinets in melamine and plywood. Custom sizes and colours.",
    oem: "OEM / ODM", moq: "Minimum order (MOQ)", moqPh: "e.g. 500 pcs, 1 container", capacity: "Monthly capacity", capacityPh: "e.g. 20,000 pcs / month",
    certs: "Certifications", certOther: "Other certifications", exports: "Export markets", exportOther: "Other markets",
    photosHint: "Factory, production line, products, packaging. Up to 6. The first photo is your cover. Large phone photos are fine — we shrink them before upload.",
    addPhotos: "Add photos", cover: "Cover", remove: "Remove", photoErr: "Could not read one file. Please use JPG or PNG.",
    photosMin: "At least 2 photos required.", photosNeed: "Please add at least 2 photos: your factory or office, and your products. Buyers skip listings without photos.",
    phone: "Phone for buyers", line: "LINE ID", website: "Website", name: "Your name", email: "Your email",
    privacy: "Phone, LINE and website appear on your page. Your email stays private — we use it only to contact you about this listing.",
    done: "complete", submit: "Submit for free listing", sending: "Uploading…",
    okTitle: "Request received", okBody: "We review new requests every day and usually publish the same day. Your page will be free and stays free. If something is unclear we will email you.",
    err: "Could not send", errMail: "Email us at inquiry@thaisupplyhub.com and we will add you manually.",
    req: "required",
  },
  th: {
    title: "ขอลงรายชื่อฟรี", sub: "Request a free listing",
    intro: "สำหรับโรงงาน ผู้ส่งออก คลังสินค้า และโลจิสติกส์ในไทย ไม่มีค่าใช้จ่ายทั้งตอนนี้และในอนาคต ยิ่งกรอกครบ หน้าบริษัทของคุณยิ่งดูน่าเชื่อถือสำหรับผู้ซื้อ แต่ช่องที่ต้องกรอกมีเฉพาะที่มีเครื่องหมาย *",
    s1: "ข้อมูลบริษัท", s2: "สินค้าและการผลิต", s3: "รูปภาพ (จำเป็น)", s4: "ช่องทางติดต่อ",
    company: "ชื่อบริษัทตามที่จดทะเบียน", dbd: "เลขทะเบียนนิติบุคคล (DBD)", dbdHint: "13 หลัก ไม่บังคับ — ใช้สำหรับป้าย Verified",
    province: "จังหวัด", provincePh: "เลือกจังหวัด…", address: "อำเภอ นิคมอุตสาหกรรม หรือที่อยู่", year: "ปีที่ก่อตั้ง", employees: "จำนวนพนักงาน", select: "เลือก…",
    btype: "ประเภทธุรกิจ", industry: "อุตสาหกรรม", industryHint: "เลือกได้หลายข้อ",
    products: "สินค้าหลักและสิ่งที่รับผลิต", productsPh: "เช่น ตู้อ่างล้างหน้าและตู้กระจก ไม้เมลามีนและไม้อัด รับทำขนาดและสีตามสั่ง",
    oem: "OEM / ODM", moq: "ยอดสั่งขั้นต่ำ (MOQ)", moqPh: "เช่น 500 ชิ้น, 1 ตู้คอนเทนเนอร์", capacity: "กำลังการผลิตต่อเดือน", capacityPh: "เช่น 20,000 ชิ้น/เดือน",
    certs: "มาตรฐาน / ใบรับรอง", certOther: "ใบรับรองอื่น ๆ", exports: "ตลาดส่งออก", exportOther: "ตลาดอื่น ๆ",
    photosHint: "โรงงาน ไลน์การผลิต สินค้า บรรจุภัณฑ์ ได้สูงสุด 6 รูป รูปแรกจะเป็นภาพหน้าปก รูปจากมือถือขนาดใหญ่ใช้ได้ ระบบจะย่อให้ก่อนอัปโหลด",
    addPhotos: "เพิ่มรูปภาพ", cover: "หน้าปก", remove: "ลบ", photoErr: "อ่านไฟล์ไม่ได้ 1 ไฟล์ กรุณาใช้ JPG หรือ PNG",
    photosMin: "ต้องมีรูปอย่างน้อย 2 รูป", photosNeed: "กรุณาเพิ่มรูปอย่างน้อย 2 รูป: โรงงานหรือสำนักงาน และสินค้าของคุณ ผู้ซื้อมักข้ามบริษัทที่ไม่มีรูป",
    phone: "เบอร์โทรสำหรับผู้ซื้อ", line: "LINE ID", website: "เว็บไซต์", name: "ชื่อผู้ติดต่อ", email: "อีเมลของคุณ",
    privacy: "เบอร์โทร LINE และเว็บไซต์จะแสดงบนหน้าบริษัท อีเมลจะไม่ถูกเผยแพร่ ใช้ติดต่อคุณเรื่องการลงรายชื่อเท่านั้น",
    done: "ครบแล้ว", submit: "ส่งข้อมูลลงรายชื่อฟรี", sending: "กำลังอัปโหลด…",
    okTitle: "ได้รับข้อมูลแล้ว", okBody: "เราตรวจคำขอใหม่ทุกวัน และมักเปิดหน้าบริษัทได้ภายในวันเดียวกัน ฟรีและจะฟรีตลอดไป หากข้อมูลไม่ชัดเจนเราจะติดต่อทางอีเมล",
    err: "ส่งไม่สำเร็จ", errMail: "ส่งอีเมลมาที่ inquiry@thaisupplyhub.com แล้วเราจะเพิ่มให้เอง",
    req: "จำเป็น",
  },
} as const;

const titleCase = (slug: string) => slug.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
const PROVINCES = Object.entries(PROVINCE_TH)
  .map(([slug, th]) => ({ en: titleCase(slug), th }))
  .sort((a, b) => (a.en === "Bangkok" ? -1 : b.en === "Bangkok" ? 1 : a.en.localeCompare(b.en)));

/** 브라우저에서 긴 변 1600px JPEG 로 줄인다. 못 읽는 파일(HEIC 등)은 null. */
async function shrink(file: File): Promise<Blob | null> {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close?.();
    return await new Promise((res) => c.toBlob((b) => res(b), "image/jpeg", 0.82));
  } catch {
    return null;
  }
}

export function FreeListingForm({ locale = "en" }: { locale?: L }) {
  const t = T[locale];
  const other: L = locale === "en" ? "th" : "en";
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [trap, setTrap] = useState("");
  const [pics, setPics] = useState<Pic[]>([]);
  const [picErr, setPicErr] = useState(false);
  const [photoShort, setPhotoShort] = useState(false);
  const photoRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState(false);
  const [filled, setFilled] = useState<Record<string, boolean>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // 완성도 막대 — 필수 말고도 페이지를 좋게 만드는 칸을 센다.
  const TRACK = ["company", "province", "business_type", "industry", "products", "oem_odm", "moq", "cert", "export", "phone", "line_id", "website", "name", "email"];
  const pct = useMemo(() => {
    const n = TRACK.filter((k) => filled[k]).length + Math.min(pics.length, MIN_PHOTOS);
    return Math.round((n / (TRACK.length + MIN_PHOTOS)) * 100);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filled, pics.length]);

  function track() {
    const f = formRef.current;
    if (!f) return;
    const fd = new FormData(f);
    const next: Record<string, boolean> = {};
    for (const k of TRACK) next[k] = fd.getAll(k).some((v) => typeof v === "string" && v.trim() !== "");
    setFilled(next);
  }

  async function addFiles(list: FileList | File[]) {
    setPicErr(false);
    const room = MAX_PHOTOS - pics.length;
    const files = [...list].filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|heic)$/i.test(f.name)).slice(0, room);
    const out: Pic[] = [];
    for (const f of files) {
      const b = await shrink(f);
      if (b) out.push({ blob: b, url: URL.createObjectURL(b) });
      else setPicErr(true);
    }
    setPics((p) => [...p, ...out].slice(0, MAX_PHOTOS));
  }

  function removePic(i: number) {
    setPics((p) => {
      URL.revokeObjectURL(p[i].url);
      return p.filter((_, j) => j !== i);
    });
  }

  function makeCover(i: number) {
    setPics((p) => [p[i], ...p.filter((_, j) => j !== i)]);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // 사진 최소 MIN_PHOTOS 장 필수 (2026-12-01 사용자 결정 — 사진 0장 신청이 계속 왔다).
    // 서버(functions/api/inquiry.ts)도 같은 수로 막는다.
    if (pics.length < MIN_PHOTOS) {
      setPhotoShort(true);
      photoRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const form = e.currentTarget;
    const fd = new FormData(form);
    fd.delete("photo_picker");
    fd.set("_subject", "Free listing request — supplier");
    fd.set("_gotcha", trap);
    fd.set("_locale", locale);
    fd.set("_source_path", window.location.pathname);
    pics.forEach((p, i) => fd.append("photos", p.blob, `photo-${i + 1}.jpg`));

    // 텔레그램 알림용 요약. 서버는 name·email·message 를 필수로 본다.
    // 빈 칸은 줄째로 뺀다 — "-" 가 줄줄이 찍혀 읽기 어렵다는 지적 (2026-12-01).
    const g = (k: string) => fd.getAll(k).map(String).filter((v) => v.trim()).join(", ");
    const pair = (...kv: [string, string][]) => kv.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(" · ");
    fd.set("message", [
      `Free listing request`,
      `Company: ${g("company")}`,
      pair(["DBD no", g("dbd_reg_no")]),
      `Province: ${g("province")}${g("address") ? ` — ${g("address")}` : ""}`,
      pair(["Type", g("business_type")], ["Industry", g("industry")]),
      `Makes: ${g("products")}`,
      pair(["OEM/ODM", g("oem_odm")], ["MOQ", g("moq")], ["Capacity", g("capacity")]),
      pair(["Certs", [g("cert"), g("cert_other")].filter(Boolean).join(", ")]),
      pair(["Exports", [g("export"), g("export_other")].filter(Boolean).join(", ")]),
      pair(["Est.", g("year_established")], ["Staff", g("employees")]),
      pair(["Phone", g("phone")], ["LINE", g("line_id")], ["Web", g("website")]),
    ].filter(Boolean).join("\n"));

    setStatus("submitting");
    setErrorMsg("");
    try {
      const res = await fetch(ENDPOINT, { method: "POST", headers: { Accept: "application/json" }, body: fd });
      if (!res.ok) {
        const body = await res.json().catch(() => null) as { error?: string } | null;
        throw new Error(body?.error || `HTTP ${res.status}`);
      }
      setStatus("success");
      pics.forEach((p) => URL.revokeObjectURL(p.url));
      setPics([]);
      form.reset();
      window.scrollTo({ top: form.getBoundingClientRect().top + window.scrollY - 100, behavior: "smooth" });
    } catch (err) {
      setStatus("error");
      setErrorMsg(err instanceof Error ? err.message : "Submit failed");
    }
  }

  if (status === "success") {
    return (
      <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-6 sm:p-8 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-2xl text-white">✓</div>
        <h3 className="font-bold text-xl text-emerald-900 mb-2">{t.okTitle}</h3>
        <p className="text-sm text-emerald-900/80 leading-relaxed max-w-lg mx-auto">{t.okBody}</p>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} onChange={track} className="rounded-2xl border border-[var(--border)] bg-white shadow-sm overflow-hidden">
      {/* 머리 + 완성도 막대 (스크롤해도 위에 붙어 있다) */}
      <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-[var(--border)] px-5 sm:px-7 py-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-bold text-lg">
            {t.title} <span className="font-normal text-sm text-[var(--muted)]">· {t.sub}</span>
          </h3>
          <span className="text-sm font-bold text-teal-700 shrink-0">{pct}% {t.done}</span>
        </div>
        <div className="mt-2 h-1.5 rounded-full bg-stone-100 overflow-hidden">
          <div className="h-full rounded-full bg-teal-600 transition-all duration-300" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="px-5 sm:px-7 py-6 space-y-8">
        <p className="text-sm text-[var(--muted)] leading-relaxed">{t.intro}</p>

        {/* 봇 트랩 — 서버가 _gotcha 를 읽어 조용히 버린다. */}
        <input type="text" value={trap} onChange={(e) => setTrap(e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden />

        {/* 1. 회사 */}
        <Section n={1} title={t.s1} alt={T[other].s1}>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field name="company" label={t.company} required placeholder="Prowood Factory Co., Ltd." className="sm:col-span-2" />
            <Field name="dbd_reg_no" label={t.dbd} hint={t.dbdHint} placeholder="0105556000000" inputMode="numeric" maxLength={13} />
            <Select name="province" label={t.province} required placeholder={t.provincePh}
                    options={PROVINCES.map((p) => [p.en, locale === "th" ? `${p.th} · ${p.en}` : `${p.en} · ${p.th}`])} />
            <Field name="address" label={t.address} placeholder={locale === "th" ? "เช่น นิคมอุตสาหกรรมอมตะซิตี้ ชลบุรี" : "e.g. Amata City Industrial Estate"} className="sm:col-span-2" />
            <Field name="year_established" label={t.year} placeholder="2005" inputMode="numeric" maxLength={4} />
            <Select name="employees" label={t.employees} placeholder={t.select} options={EMPLOYEES.map((e) => [e, e])} />
          </div>
        </Section>

        {/* 2. 제품 */}
        <Section n={2} title={t.s2} alt={T[other].s2}>
          <Group label={t.btype}>
            <Cards name="business_type" type="radio" options={BUSINESS.map(([v, en, th]) => [v, locale === "th" ? th : en, locale === "th" ? en : th])} />
          </Group>
          <Group label={t.industry} hint={t.industryHint}>
            <Chips name="industry" options={INDUSTRIES.map(([v, en, th]) => [v, locale === "th" ? th : en])} />
          </Group>
          <Area name="products" label={t.products} required placeholder={t.productsPh} rows={3} />
          <Group label={t.oem}>
            <Cards name="oem_odm" type="radio" options={OEM.map(([v, en, th]) => [v, locale === "th" ? th : en, locale === "th" ? en : th])} />
          </Group>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field name="moq" label={t.moq} placeholder={t.moqPh} />
            <Field name="capacity" label={t.capacity} placeholder={t.capacityPh} />
          </div>
          <Group label={t.certs}>
            <Chips name="cert" options={CERTS.map((c) => [c, c])} />
            <Field name="cert_other" label={t.certOther} placeholder="ISO 22000, FSC, CE …" className="mt-3" />
          </Group>
          <Group label={t.exports}>
            <Chips name="export" options={EXPORTS.map(([en, th]) => [en, locale === "th" ? th : en])} />
            <Field name="export_other" label={t.exportOther} placeholder={locale === "th" ? "เช่น แอฟริกา" : "e.g. Africa"} className="mt-3" />
          </Group>
        </Section>

        {/* 3. 사진 */}
        <Section n={3} title={t.s3} alt={T[other].s3}>
          <p className="text-sm text-[var(--muted)] -mt-1 mb-3">
            <strong className="text-[var(--fg)]">{t.photosMin}</strong> {t.photosHint}
          </p>
          <div
            ref={photoRef}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
            className={`grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl p-3 border-2 border-dashed transition ${drag ? "border-teal-600 bg-teal-50" : "border-stone-200"}`}
          >
            {pics.map((p, i) => (
              <div key={p.url} className={`relative rounded-lg overflow-hidden bg-stone-100 aspect-[4/3] ${i === 0 ? "ring-2 ring-teal-600" : ""}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" className="w-full h-full object-cover" />
                {i === 0 ? (
                  <span className="absolute left-1.5 top-1.5 rounded bg-teal-700 px-1.5 py-0.5 text-[11px] font-bold text-white">{t.cover}</span>
                ) : (
                  <button type="button" onClick={() => makeCover(i)} className="absolute left-1.5 top-1.5 rounded bg-white/90 px-1.5 py-0.5 text-[11px] font-bold text-stone-800 hover:bg-white">
                    ★ {t.cover}
                  </button>
                )}
                <button type="button" onClick={() => removePic(i)} aria-label={t.remove}
                        className="absolute right-1.5 top-1.5 h-7 w-7 rounded-full bg-black/60 text-white text-sm leading-none hover:bg-black/80">✕</button>
              </div>
            ))}
            {pics.length < MAX_PHOTOS && (
              <button type="button" onClick={() => fileRef.current?.click()}
                      className="aspect-[4/3] rounded-lg border border-stone-200 bg-stone-50 hover:bg-teal-50 hover:border-teal-400 flex flex-col items-center justify-center gap-1 text-stone-600 transition">
                <span className="text-3xl leading-none">＋</span>
                <span className="text-sm font-bold">{t.addPhotos}</span>
                <span className="text-xs text-stone-400">{pics.length} / {MAX_PHOTOS}</span>
              </button>
            )}
          </div>
          <input ref={fileRef} name="photo_picker" type="file" accept="image/*" multiple className="hidden"
                 onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
          {picErr && <p className="mt-2 text-sm text-amber-700">{t.photoErr}</p>}
          {photoShort && pics.length < MIN_PHOTOS && (
            <p role="alert" className="mt-2 rounded-lg bg-red-50 border border-red-200 p-3 text-sm font-semibold text-red-800">{t.photosNeed}</p>
          )}
        </Section>

        {/* 4. 연락처 */}
        <Section n={4} title={t.s4} alt={T[other].s4}>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field name="phone" label={t.phone} required placeholder="+66 2 000 0000" type="tel" />
            <Field name="line_id" label={t.line} placeholder="@yourcompany" />
            <Field name="website" label={t.website} placeholder="https://" className="sm:col-span-2" />
            <Field name="name" label={t.name} required placeholder={locale === "th" ? "ชื่อ-นามสกุล" : "Contact person"} />
            <Field name="email" label={t.email} type="email" required placeholder="you@company.com" />
          </div>
          <p className="mt-3 flex gap-2 text-xs text-[var(--muted)] leading-relaxed">
            <span aria-hidden>🔒</span>{t.privacy}
          </p>
        </Section>

        {status === "error" && (
          <p className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800">
            {t.err} ({errorMsg}). {t.errMail}
          </p>
        )}

        <button type="submit" disabled={status === "submitting"}
                className="w-full rounded-xl bg-teal-700 py-3.5 text-base font-bold text-white hover:bg-teal-800 disabled:opacity-60 transition">
          {status === "submitting" ? t.sending : t.submit}
        </button>
      </div>
    </form>
  );
}

function Section({ n, title, alt, children }: { n: number; title: string; alt: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-4 flex items-center gap-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-700 text-sm font-bold text-white">{n}</span>
        <span className="font-bold text-base">{title}</span>
        <span className="text-sm text-[var(--muted)]">{alt}</span>
      </legend>
      {children}
    </fieldset>
  );
}

const inputCls = "w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20";

function Label({ htmlFor, label, required }: { htmlFor?: string; label: string; required?: boolean }) {
  return (
    <label className="block text-sm font-semibold text-stone-800 mb-1.5" htmlFor={htmlFor}>
      {label}{required && <span className="text-red-600"> *</span>}
    </label>
  );
}

function Field({ name, label, required, placeholder, hint, type = "text", className = "", inputMode, maxLength }: {
  name: string; label: string; required?: boolean; placeholder?: string; hint?: string; type?: string;
  className?: string; inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"]; maxLength?: number;
}) {
  return (
    <div className={className}>
      <Label htmlFor={name} label={label} required={required} />
      <input id={name} name={name} type={type} required={required} placeholder={placeholder}
             inputMode={inputMode} maxLength={maxLength} className={inputCls} />
      {hint && <p className="mt-1 text-xs text-[var(--muted)]">{hint}</p>}
    </div>
  );
}

function Area({ name, label, required, placeholder, rows = 2 }: {
  name: string; label: string; required?: boolean; placeholder?: string; rows?: number;
}) {
  return (
    <div>
      <Label htmlFor={name} label={label} required={required} />
      <textarea id={name} name={name} required={required} rows={rows} placeholder={placeholder} className={inputCls} />
    </div>
  );
}

function Select({ name, label, required, placeholder, options }: {
  name: string; label: string; required?: boolean; placeholder: string; options: [string, string][];
}) {
  return (
    <div>
      <Label htmlFor={name} label={label} required={required} />
      <select id={name} name={name} required={required} defaultValue="" className={inputCls}>
        <option value="" disabled>{placeholder}</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}

function Group({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm font-semibold text-stone-800 mb-2">
        {label}{hint && <span className="font-normal text-[var(--muted)]"> · {hint}</span>}
      </p>
      {children}
    </div>
  );
}

/** 여러 개 고르는 알약 버튼 (checkbox). */
function Chips({ name, options }: { name: string; options: [string, string][] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, l]) => (
        <label key={v} className="cursor-pointer">
          <input type="checkbox" name={name} value={v} className="peer sr-only" />
          <span className="inline-block select-none rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-sm text-stone-700 transition hover:border-teal-500 peer-checked:border-teal-700 peer-checked:bg-teal-700 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-teal-600/40">
            {l}
          </span>
        </label>
      ))}
    </div>
  );
}

/** 하나 고르는 카드 (radio). 두 번째 줄은 다른 언어 이름. */
function Cards({ name, options, type }: { name: string; options: [string, string, string][]; type: "radio" }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {options.map(([v, main, sub]) => (
        <label key={v} className="cursor-pointer">
          <input type={type} name={name} value={v} className="peer sr-only" />
          <span className="flex h-full flex-col rounded-xl border border-stone-300 bg-white px-3 py-2.5 transition hover:border-teal-500 peer-checked:border-teal-700 peer-checked:bg-teal-50 peer-checked:ring-1 peer-checked:ring-teal-700 peer-focus-visible:ring-2 peer-focus-visible:ring-teal-600/40">
            <span className="text-sm font-bold text-stone-900">{main}</span>
            <span className="text-xs text-[var(--muted)]">{sub}</span>
          </span>
        </label>
      ))}
    </div>
  );
}
