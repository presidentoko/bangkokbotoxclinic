"use client";
// 일반 문의 폼 — /api/lead 로 보내고, 알림은 텔레그램으로 간다 (2026-11-05: 공개 연락처는 이 폼 하나).
import { useState } from "react";
import type { Lang } from "@/lib/types";

const T: Record<Lang, { name: string; email: string; message: string; send: string; sending: string; ok: string; err: string }> = {
  en: { name: "Your name (optional)", email: "Your email", message: "Your message", send: "Send message", sending: "Sending…", ok: "✓ Sent. We will reply to your email.", err: "Something went wrong. Please try again." },
  ko: { name: "이름 (선택)", email: "이메일", message: "문의 내용", send: "보내기", sending: "보내는 중…", ok: "✓ 접수되었습니다. 이메일로 답변드리겠습니다.", err: "문제가 생겼습니다. 다시 시도해 주세요." },
  th: { name: "ชื่อ (ไม่บังคับ)", email: "อีเมล", message: "ข้อความ", send: "ส่งข้อความ", sending: "กำลังส่ง…", ok: "✓ ส่งแล้ว เราจะตอบกลับทางอีเมล", err: "เกิดข้อผิดพลาด กรุณาลองอีกครั้ง" },
  zh: { name: "姓名（选填）", email: "邮箱", message: "留言内容", send: "发送", sending: "发送中…", ok: "✓ 已发送，我们会通过邮箱回复。", err: "出错了，请重试。" },
  ar: { name: "الاسم (اختياري)", email: "بريدك الإلكتروني", message: "رسالتك", send: "إرسال", sending: "جارٍ الإرسال…", ok: "✓ تم الإرسال. سنرد على بريدك.", err: "حدث خطأ. حاول مرة أخرى." },
};

export default function ContactForm({ lang }: { lang: Lang }) {
  const t = T[lang] ?? T.en;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [hp, setHp] = useState(""); // honeypot
  const [state, setState] = useState<"idle" | "busy" | "ok" | "err">("idle");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (state === "busy") return;
    setState("busy");
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message, context: `contact-page · ${lang}`, _hp: hp }),
      });
      setState(res.ok ? "ok" : "err");
    } catch {
      setState("err");
    }
  }

  if (state === "ok") {
    return <p className="rounded-xl border-2 border-emerald-200 bg-emerald-50 p-5 text-sm font-semibold text-emerald-800">{t.ok}</p>;
  }

  const field = "w-full rounded-lg border bg-white px-3 py-2.5 text-sm";
  const border = { borderColor: "rgb(var(--border))" } as const;
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate={false}>
      <input type="text" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)}
        className="hidden" aria-hidden="true" />
      <input className={field} style={border} placeholder={t.name} value={name} onChange={(e) => setName(e.target.value)} maxLength={200} />
      <input className={field} style={border} type="email" required placeholder={t.email} value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} />
      <textarea className={field} style={border} required rows={5} placeholder={t.message} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} />
      <button type="submit" disabled={state === "busy"}
        className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-black text-white hover:bg-emerald-700 disabled:opacity-60">
        {state === "busy" ? t.sending : t.send}
      </button>
      {state === "err" && <p className="text-sm text-rose-600">{t.err}</p>}
    </form>
  );
}
