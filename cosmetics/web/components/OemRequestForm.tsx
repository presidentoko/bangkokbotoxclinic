"use client";
import { useState } from "react";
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
  type Opt,
} from "@/lib/oem-config";

/**
 * 생산 요청서. 전부 객관식이고 자유 입력은 성분과 메모 둘뿐 — 목표는 3분이다.
 *
 * 한 화면에 다 둔다(단계 나누지 않음). 단계를 쪼개면 이탈 지점이 늘고, 요청이
 * 하루 몇 건인 단계에서 측정할 수 없는 최적화다.
 */

type Props = { locale: string; source: string; presetCategory?: string };

export function OemRequestForm({ locale, source, presetCategory }: Props) {
  const th = locale === "th";
  const L = (o: Opt) => (th ? o.th : o.en);

  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState(presetCategory ?? "");
  const [volume, setVolume] = useState("");
  const [quantity, setQuantity] = useState("");
  const [budget, setBudget] = useState("");
  const [packaging, setPackaging] = useState("");
  const [launch, setLaunch] = useState("");
  const [channel, setChannel] = useState("");
  const [services, setServices] = useState<string[]>([]);
  const [ingredients, setIngredients] = useState("");
  const [note, setNote] = useState("");
  const [contactKind, setContactKind] = useState("line");
  const [contact, setContact] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [missing, setMissing] = useState<string[]>([]);

  const toggle = (v: string) =>
    setServices((s) => (s.includes(v) ? s.filter((x) => x !== v) : [...s, v]));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("loading");
    setMissing([]);
    try {
      const res = await fetch("/api/oem-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brand, category, volume, quantity, budget, packaging, launch, channel,
          services, ingredients, note, contactKind, contact, website,
          source, locale,
        }),
      });
      if (res.ok) {
        setState("done");
        return;
      }
      const j = (await res.json().catch(() => ({}))) as { fields?: string[] };
      setMissing(j.fields ?? []);
      setState("error");
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <div className="rounded-2xl border border-[#efe1db] bg-white px-6 py-8 text-center shadow-sm shadow-rose-100">
        <p className="text-lg font-semibold text-neutral-800">
          {th ? "ได้รับคำขอแล้ว ✓" : "Request received ✓"}
        </p>
        <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
          {th
            ? "เราจะส่งคำขอนี้ให้โรงงานที่ตรงกับเงื่อนไขของคุณ และติดต่อกลับทางช่องทางที่คุณให้ไว้ ภายใน 2 วันทำการ"
            : "We'll pass this to the factories that fit your requirements and come back to you on the channel you gave, within two working days."}
        </p>
        <p className="mt-3 text-xs text-neutral-400">
          {th
            ? "เราไม่เปิดเผยเบอร์หรือ LINE ของคุณให้โรงงาน จนกว่าคุณจะเลือกโรงงานเอง"
            : "We don't share your phone or LINE with any factory until you pick one."}
        </p>
      </div>
    );
  }

  const Group = ({
    label,
    opts,
    value,
    set,
    name,
  }: { label: string; opts: Opt[]; value: string; set: (v: string) => void; name: string }) => (
    <fieldset className={missing.includes(name) ? "rounded-xl ring-2 ring-rose-300 p-2 -m-2" : ""}>
      <legend className="text-sm font-semibold text-neutral-800 mb-2">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {opts.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => set(o.value)}
            aria-pressed={value === o.value}
            className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
              value === o.value
                ? "border-rose-400 bg-rose-50 text-rose-700 font-medium"
                : "border-[#efe1db] bg-white text-neutral-600 hover:border-rose-200"
            }`}
          >
            {L(o)}
          </button>
        ))}
      </div>
    </fieldset>
  );

  return (
    <form onSubmit={submit} className="not-prose space-y-6">
      <fieldset className={missing.includes("brand") ? "rounded-xl ring-2 ring-rose-300 p-2 -m-2" : ""}>
        <legend className="text-sm font-semibold text-neutral-800 mb-2">
          {th ? "ชื่อแบรนด์ (หรือชื่อคุณ)" : "Brand name (or yours)"}
        </legend>
        <input
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          maxLength={MAX_BRAND}
          className="w-full rounded-xl border border-[#efe1db] bg-white px-4 py-2.5 text-sm outline-none focus:border-rose-300"
          placeholder={th ? "เช่น นูรี" : "e.g. nuri"}
        />
      </fieldset>

      <Group label={th ? "ประเภทสินค้า" : "Product type"} opts={CATEGORIES} value={category} set={setCategory} name="category" />
      <Group label={th ? "ขนาดบรรจุ" : "Size"} opts={VOLUMES} value={volume} set={setVolume} name="volume" />
      <Group label={th ? "จำนวนล็อตแรก" : "First batch quantity"} opts={QUANTITIES} value={quantity} set={setQuantity} name="quantity" />
      <Group label={th ? "งบประมาณรวม" : "Total budget"} opts={BUDGETS} value={budget} set={setBudget} name="budget" />
      <Group label={th ? "บรรจุภัณฑ์" : "Packaging"} opts={PACKAGING} value={packaging} set={setPackaging} name="packaging" />

      <fieldset>
        <legend className="text-sm font-semibold text-neutral-800 mb-2">
          {th ? "ต้องการให้ช่วยเรื่องไหน (เลือกได้หลายข้อ)" : "Services needed (pick any)"}
        </legend>
        <div className="flex flex-wrap gap-2">
          {SERVICES.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => toggle(o.value)}
              aria-pressed={services.includes(o.value)}
              className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
                services.includes(o.value)
                  ? "border-rose-400 bg-rose-50 text-rose-700 font-medium"
                  : "border-[#efe1db] bg-white text-neutral-600 hover:border-rose-200"
              }`}
            >
              {L(o)}
            </button>
          ))}
        </div>
      </fieldset>

      <Group label={th ? "ต้องการเปิดตัวเมื่อไหร่" : "Launch by"} opts={LAUNCH} value={launch} set={setLaunch} name="launch" />
      <Group label={th ? "ช่องทางที่จะขาย" : "Sales channel"} opts={CHANNELS} value={channel} set={setChannel} name="channel" />

      <fieldset>
        <legend className="text-sm font-semibold text-neutral-800 mb-2">
          {th ? "ส่วนผสมที่ต้องมี / ต้องไม่มี" : "Ingredients to include / avoid"}
        </legend>
        <input
          value={ingredients}
          onChange={(e) => setIngredients(e.target.value)}
          maxLength={MAX_INGREDIENTS}
          className="w-full rounded-xl border border-[#efe1db] bg-white px-4 py-2.5 text-sm outline-none focus:border-rose-300"
          placeholder={
            th
              ? "เช่น ต้องมีไนอาซินาไมด์ · ไม่มีแอลกอฮอล์ น้ำหอม"
              : "e.g. must have niacinamide · no alcohol, no fragrance"
          }
        />
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold text-neutral-800 mb-2">
          {th ? "อย่างอื่นที่อยากบอกโรงงาน" : "Anything else for the factory"}
        </legend>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={MAX_NOTE}
          rows={3}
          className="w-full rounded-xl border border-[#efe1db] bg-white px-4 py-2.5 text-sm outline-none focus:border-rose-300"
        />
      </fieldset>

      <fieldset className={missing.includes("contact") || missing.includes("contactKind") ? "rounded-xl ring-2 ring-rose-300 p-2 -m-2" : ""}>
        <legend className="text-sm font-semibold text-neutral-800 mb-2">
          {th ? "ให้เราติดต่อกลับทางไหน" : "How should we reach you"}
        </legend>
        <div className="flex flex-wrap gap-2 mb-2">
          {CONTACT_KINDS.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => setContactKind(o.value)}
              aria-pressed={contactKind === o.value}
              className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
                contactKind === o.value
                  ? "border-rose-400 bg-rose-50 text-rose-700 font-medium"
                  : "border-[#efe1db] bg-white text-neutral-600 hover:border-rose-200"
              }`}
            >
              {L(o)}
            </button>
          ))}
        </div>
        <input
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          maxLength={MAX_CONTACT}
          className="w-full rounded-xl border border-[#efe1db] bg-white px-4 py-2.5 text-sm outline-none focus:border-rose-300"
          placeholder={contactKind === "line" ? "@yourline" : contactKind === "phone" ? "08x-xxx-xxxx" : "you@example.com"}
        />
      </fieldset>

      {/* 허니팟 — 사람에게는 보이지 않는다. aria-hidden + tabIndex 로 스크린리더와
          키보드 이동에서도 빠진다. */}
      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {state === "error" && (
        <p className="text-sm text-rose-600">
          {missing.length
            ? th
              ? "ยังมีข้อที่ไม่ได้เลือก — ดูช่องที่มีกรอบสีแดง"
              : "Some answers are missing — see the outlined boxes."
            : th
              ? "ส่งไม่สำเร็จ ลองอีกครั้งนะครับ"
              : "Could not send. Please try again."}
        </p>
      )}

      <button
        type="submit"
        disabled={state === "loading"}
        className="w-full rounded-full bg-rose-500 px-6 py-3 font-semibold text-white transition-colors hover:bg-rose-600 disabled:opacity-60"
      >
        {state === "loading"
          ? th ? "กำลังส่ง…" : "Sending…"
          : th ? "ขอใบเสนอราคา — ฟรี" : "Request quotes — free"}
      </button>

      <p className="text-center text-xs text-neutral-400">
        {th
          ? "ฟรีสำหรับผู้สร้างแบรนด์ · เราไม่เปิดเผยข้อมูลติดต่อของคุณให้โรงงานจนกว่าคุณจะเลือก"
          : "Free for brand owners · we don't share your contact details with any factory until you choose one."}
      </p>
    </form>
  );
}
