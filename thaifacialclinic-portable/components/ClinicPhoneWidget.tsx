// One-click contact widget — phone + WhatsApp + LINE + email.

import type { Clinic } from "@/lib/types";

export default function ClinicPhoneWidget({ clinic }: { clinic: Clinic }) {
  // 2026-11-17: "Open now / Closed" 배지 제거 — 클리닉별 영업시간 데이터가 없고 전부 10am–8pm 으로 가정한 값이었다.
  const phone = clinic.phone || "";
  const phoneStripped = phone.replace(/[^+\d]/g, "");

  return (
    <section className="rounded-2xl border-2 bg-white p-5" style={{ borderColor: "rgb(var(--border))" }}>
      <div className="flex items-baseline justify-between gap-3 mb-3 flex-wrap">
        <div>
          <div className="text-xs font-black uppercase tracking-widest text-[rgb(var(--muted))]">Contact this clinic</div>
          <h3 className="text-base font-black mt-0.5">{clinic.name}</h3>
        </div>
      </div>
      <p className="text-xs text-[rgb(var(--muted))] mb-3">Check opening hours with the clinic before you visit.</p>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {phone && (
          <a href={`tel:${phoneStripped}`}
            className="flex flex-col items-center justify-center rounded-xl bg-slate-900 text-white px-3 py-3 font-bold hover:bg-black transition">
            <span className="text-xl mb-0.5">📞</span>
            <span className="text-xs">Call</span>
          </a>
        )}
        {/* 2026-08-20: phone 가드가 없어서 번호 없는 클리닉에선 https://wa.me/ 로
            링크가 나갔다 — WhatsApp 홈으로 튕기는 죽은 버튼이다. */}
        {phone && (
          <a href={`https://wa.me/${phoneStripped}`} target="_blank" rel="noopener noreferrer"
            className="flex flex-col items-center justify-center rounded-xl bg-[#25d366] text-white px-3 py-3 font-bold hover:opacity-90 transition">
            <span className="text-xl mb-0.5">📱</span>
            <span className="text-xs">WhatsApp</span>
          </a>
        )}
        <a href="#booking"
          className="flex flex-col items-center justify-center rounded-xl bg-[#06c755] text-white px-3 py-3 font-bold hover:opacity-90 transition">
          <span className="text-xl mb-0.5">💬</span>
          <span className="text-xs">LINE</span>
        </a>
        <a href="#booking"
          className="flex flex-col items-center justify-center rounded-xl bg-emerald-600 text-white px-3 py-3 font-bold hover:bg-emerald-700 transition">
          <span className="text-xl mb-0.5">📧</span>
          <span className="text-xs">Email</span>
        </a>
      </div>
    </section>
  );
}
