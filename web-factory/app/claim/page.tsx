import type { Metadata } from "next";
import { ClaimForm } from "@/components/ClaimForm";

export const metadata: Metadata = {
  title: "Claim your company profile — free",
  description: "Thai manufacturers and suppliers: claim your free ThaiSupplyHub profile, correct the details and receive buyer quote requests.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/claim" },
};

export default function ClaimPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <p className="text-xs font-bold uppercase tracking-wide text-teal-700 mb-2">For suppliers</p>
      <h1 className="text-3xl font-bold text-stone-900 font-display mb-2">Claim your company profile</h1>
      <p lang="th" className="text-lg text-stone-700 mb-3">ยืนยันโปรไฟล์บริษัทของคุณ ฟรี</p>
      <p className="text-stone-600 mb-8 leading-relaxed">
        Free, takes one minute. We call or LINE you to confirm, then update your profile with the details you give us.
      </p>
      <ClaimForm />
    </div>
  );
}
