"use client";

// 프로필 인수(claim) 짧은 폼. 필수는 이름 + 전화/LINE 하나뿐이다.
// 태국 SME 는 업무 이메일보다 전화·LINE 을 쓴다 (functions/api/inquiry.ts 주석 참고).
// 정적 export 라 쿼리스트링은 클라이언트에서 읽는다.

import { useEffect, useState } from "react";
import { FindMyCompany } from "@/components/FindMyCompany";

type Status = "idle" | "submitting" | "success" | "error";

export function ClaimForm() {
  const [id, setId] = useState<string | null>(null);
  const [company, setCompany] = useState("");
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [trap, setTrap] = useState("");

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setId(p.get("id"));
    setCompany(p.get("name") ?? "");
    setReady(true);
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const profileUrl = id ? `https://thaisupplyhub.com/supplier/${id}` : "";
    fd.set("_gotcha", trap);
    fd.set("_source_path", window.location.pathname);
    fd.set("_supplier_name", `CLAIM: ${company || "unknown"}`);
    if (profileUrl) fd.set("_supplier_url", profileUrl);
    fd.set("company", company);
    fd.set(
      "message",
      [
        `Profile claim request`,
        `Company: ${company || "-"}`,
        `Profile: ${profileUrl || "-"}`,
        `Role: ${fd.get("role") || "-"}`,
        `LINE ID: ${fd.get("line") || "-"}`,
        `Wants changed: ${fd.get("changes") || "-"}`,
      ].join("\n"),
    );

    setStatus("submitting");
    try {
      const res = await fetch("/api/inquiry", { method: "POST", headers: { Accept: "application/json" }, body: fd });
      if (!res.ok) throw new Error(String(res.status));
      setStatus("success");
    } catch {
      setStatus("error");
    }
  }

  if (!ready) return null;

  if (!id) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-5">
        <p className="text-sm text-stone-600 mb-4">
          Search for your company first. Most Thai manufacturers are already listed.
        </p>
        <FindMyCompany autoFocus />
      </div>
    );
  }

  if (status === "success") {
    return (
      <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-6">
        <h2 className="font-bold text-lg text-emerald-900 mb-2">
          Request received <span lang="th" className="font-normal">· ได้รับคำขอแล้ว</span>
        </h2>
        <p className="text-sm text-emerald-900/80 leading-relaxed">
          We will contact you by phone or LINE within 2 business days to confirm you work at {company || "the company"}.
          After that we update the profile with your details.
        </p>
        <p lang="th" className="text-sm text-emerald-900/80 leading-relaxed mt-2">
          เราจะติดต่อกลับทางโทรศัพท์หรือ LINE ภายใน 2 วันทำการ เพื่อยืนยันว่าคุณทำงานที่บริษัทนี้
        </p>
        <a href={`/supplier/${id}`} className="inline-block mt-4 text-sm font-bold underline">Back to the profile</a>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
      <p className="text-xs font-bold uppercase tracking-wide text-stone-500">Claiming</p>
      <p className="text-lg font-bold text-stone-900 mb-1 break-words">{company || "This company"}</p>
      <a href={`/supplier/${id}`} className="text-sm underline text-stone-600">View current profile</a>

      <input type="text" value={trap} onChange={(e) => setTrap(e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden />

      <div className="grid gap-4 mt-6">
        <F name="name" label="Your name" th="ชื่อของคุณ" required />
        <F name="role" label="Your role (optional)" th="ตำแหน่ง" placeholder="Owner, sales manager…" />
        <F name="phone" label="Phone" th="เบอร์โทรศัพท์" required type="tel" placeholder="08x xxx xxxx" />
        <F name="line" label="LINE ID (optional)" th="ไลน์ไอดี" />
        <F name="email" label="Email (optional)" th="อีเมล" type="email" />
        <div>
          <label htmlFor="changes" className="block text-sm font-bold mb-1.5">
            Anything to change on the profile? (optional) <span lang="th" className="font-normal text-stone-500">· ต้องการแก้ไขอะไร</span>
          </label>
          <textarea id="changes" name="changes" rows={3} className="w-full border border-stone-300 rounded-lg px-3 py-2 text-base" placeholder="New phone number, products, certifications…" />
        </div>
      </div>

      {status === "error" && (
        <p className="mt-4 text-sm text-red-700">Could not send. Please try again, or use the contact page.</p>
      )}

      <button
        type="submit"
        disabled={status === "submitting"}
        className="mt-6 w-full sm:w-auto rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-bold px-6 py-3"
      >
        {status === "submitting" ? "Sending…" : "Claim profile — free"} <span lang="th" className="font-normal">· ยืนยันฟรี</span>
      </button>
      <p className="text-xs text-stone-500 mt-3">
        Listing and claiming are free. If we broker an order for you, a success fee applies only when that order closes.
      </p>
    </form>
  );
}

function F({ name, label, th, required, type = "text", placeholder }: {
  name: string; label: string; th: string; required?: boolean; type?: string; placeholder?: string;
}) {
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-bold mb-1.5">
        {label}{required && <span className="text-red-600"> *</span>} <span lang="th" className="font-normal text-stone-500">· {th}</span>
      </label>
      <input id={name} name={name} type={type} required={required} placeholder={placeholder}
             className="w-full border border-stone-300 rounded-lg px-3 py-2.5 text-base" />
    </div>
  );
}
