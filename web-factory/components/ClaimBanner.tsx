// "이 회사 담당자세요?" — 공급사 페이지에서 바로 프로필 인수(claim)로 보낸다.
//
// 왜 (2026-11-10): 대부분의 공급사는 이미 디렉터리에 있다 (Google 공개 프로필에서
// 수집). 그래서 영업 현장에서 필요한 건 긴 신규 등록 폼이 아니라
// "이미 있는 내 프로필 확인 → 연락처 2개 남기기" 다. /for-suppliers 의 신규
// 등록 폼은 디렉터리에 없는 회사용으로 그대로 둔다.

type Props = { id: string; name: string; locale?: "en" | "th" };

export function ClaimBanner({ id, name, locale = "en" }: Props) {
  const href = `/claim?id=${encodeURIComponent(id)}&name=${encodeURIComponent(name)}`;
  const th = locale === "th";
  return (
    <section className="mb-8 rounded-2xl border border-teal-200 bg-teal-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5">
      <div className="flex-1 min-w-0">
        <p className="font-bold text-teal-950">
          {th ? "คุณเป็นเจ้าของหรือพนักงานของบริษัทนี้ใช่ไหม?" : "Do you work at this company?"}
        </p>
        <p className="text-sm text-teal-900/80 mt-0.5">
          {th
            ? "ยืนยันโปรไฟล์และแก้ไขข้อมูลบริษัทของคุณ ไม่มีค่าใช้จ่าย"
            : "Claim this profile for free and keep your phone, products and certifications up to date for overseas buyers."}
        </p>
      </div>
      <a
        href={href}
        rel="nofollow"
        className="shrink-0 inline-flex items-center justify-center rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold px-5 py-2.5 text-sm"
      >
        {th ? "ยืนยันโปรไฟล์ฟรี" : "Claim this profile — free"}
      </a>
    </section>
  );
}
