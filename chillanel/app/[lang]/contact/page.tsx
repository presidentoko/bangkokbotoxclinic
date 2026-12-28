import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { tFor } from "@/lib/i18n";
import { isLang, SITE, hreflangAlternates, ogLocale } from "@/lib/site";
import { Breadcrumbs } from "@/components/Breadcrumbs";

// 연락처 페이지 (2026-12-29, 애드센스 신청 준비). 새 연락 수단을 만들지 않는다:
// 이 사이트에 실제로 있는 두 폼(광고 문의 /advertise, 장소 페이지의 "정보 오류 신고")만
// 안내한다. 둘 다 app/api/contact → 운영자 텔레그램으로 간다(privacy 페이지와 같은 설명).
const COPY: Record<string, {
  title: string; desc: string; intro: string;
  fixTitle: string; fixBody: string;
  adTitle: string; adBody: string; adLink: string;
  otherTitle: string; otherBody: string;
  privacy: string;
}> = {
  en: {
    title: "Contact chillanel",
    desc: "How to reach chillanel: report a wrong listing or ask for a removal, or send a business or advertising enquiry. Both forms go straight to the site operator.",
    intro: "chillanel is run by Yunmin Shin from Bangkok. There is no phone line or public email address. The two forms below are the only way messages reach us, and both are read by the site operator.",
    fixTitle: "Wrong information, or a removal request",
    fixBody: "Open the page of the place you mean and use the \"Report incorrect info\" form on that page. It tells us exactly which listing it is. Use it for wrong hours, prices, addresses, closed places, or if you own the venue and want the listing corrected or taken down.",
    adTitle: "Business, advertising and other enquiries",
    adBody: "For advertising, partnerships or any other question, send a message with the enquiry form. Leave a contact detail (email, LINE or phone) so we can reply.",
    adLink: "Open the enquiry form",
    otherTitle: "What we cannot help with",
    otherBody: "We do not take bookings and we are not any of the venues listed. To book or ask about a treatment, contact the venue directly using the details on its page.",
    privacy: "What happens to what you send is explained in the Privacy Policy.",
  },
  th: {
    title: "ติดต่อ chillanel",
    desc: "วิธีติดต่อ chillanel: แจ้งข้อมูลร้านที่ไม่ถูกต้องหรือขอให้นำออก หรือส่งคำถามเรื่องธุรกิจและโฆษณา ทั้งสองแบบฟอร์มส่งถึงผู้ดูแลเว็บไซต์โดยตรง",
    intro: "chillanel ดำเนินงานโดย Yunmin Shin ในกรุงเทพฯ ไม่มีหมายเลขโทรศัพท์หรืออีเมลสาธารณะ แบบฟอร์มสองแบบด้านล่างเป็นช่องทางเดียวที่ข้อความจะถึงเรา และผู้ดูแลเว็บไซต์เป็นผู้อ่านเอง",
    fixTitle: "ข้อมูลไม่ถูกต้อง หรือขอให้นำร้านออก",
    fixBody: "เปิดหน้าของร้านนั้น แล้วใช้แบบฟอร์ม \"แจ้งข้อมูลผิดพลาด\" ในหน้านั้น เราจะรู้ทันทีว่าเป็นร้านไหน ใช้แจ้งเวลาเปิด-ปิด ราคา ที่อยู่ หรือร้านที่ปิดกิจการแล้ว และหากคุณเป็นเจ้าของร้าน ก็ขอให้แก้ไขหรือนำข้อมูลออกได้",
    adTitle: "ธุรกิจ โฆษณา และคำถามอื่น ๆ",
    adBody: "เรื่องโฆษณา ความร่วมมือ หรือคำถามอื่น ๆ ส่งข้อความผ่านแบบฟอร์มสอบถาม และใส่ช่องทางติดต่อกลับ (อีเมล LINE หรือโทรศัพท์) เพื่อให้เราตอบกลับได้",
    adLink: "เปิดแบบฟอร์มสอบถาม",
    otherTitle: "เรื่องที่เราช่วยไม่ได้",
    otherBody: "เราไม่รับจองคิว และเราไม่ใช่ร้านใดในรายชื่อ หากต้องการจองหรือสอบถามเรื่องบริการ โปรดติดต่อร้านโดยตรงตามข้อมูลในหน้าของร้าน",
    privacy: "ข้อมูลที่คุณส่งมาจะถูกใช้อย่างไร อ่านได้ในนโยบายความเป็นส่วนตัว",
  },
  ko: {
    title: "chillanel 연락처",
    desc: "chillanel에 연락하는 방법: 잘못된 업소 정보 신고·삭제 요청, 또는 비즈니스·광고 문의. 두 양식 모두 사이트 운영자에게 바로 갑니다.",
    intro: "chillanel은 방콕에서 Yunmin Shin이 운영합니다. 전화나 공개 이메일 주소는 없습니다. 아래 두 양식이 메시지가 저희에게 오는 유일한 방법이며, 운영자가 직접 읽습니다.",
    fixTitle: "잘못된 정보, 또는 삭제 요청",
    fixBody: "해당 업소 페이지를 열고 그 페이지의 \"정보 오류 제보\" 양식을 쓰세요. 어떤 업소인지 바로 알 수 있습니다. 영업시간·가격·주소 오류, 폐업, 또는 업소 주인이 정보 수정이나 삭제를 원할 때 쓰면 됩니다.",
    adTitle: "비즈니스·광고·기타 문의",
    adBody: "광고, 제휴, 그 밖의 질문은 문의 양식으로 보내 주세요. 답장을 받을 연락처(이메일, LINE, 전화)를 남겨 주세요.",
    adLink: "문의 양식 열기",
    otherTitle: "도와드릴 수 없는 일",
    otherBody: "저희는 예약을 받지 않으며 목록에 있는 어떤 업소도 아닙니다. 예약이나 시술 문의는 업소 페이지의 연락처로 업소에 직접 하세요.",
    privacy: "보내신 내용이 어떻게 처리되는지는 개인정보처리방침에 있습니다.",
  },
};

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const c = COPY[lang] ?? COPY.en;
  return {
    title: `${c.title} — ${SITE.name}`,
    description: c.desc,
    alternates: {
      canonical: `/${lang}/contact`,
      languages: hreflangAlternates((l) => `/${l}/contact`),
    },
    openGraph: { url: `${SITE.origin}/${lang}/contact`, siteName: SITE.name, locale: ogLocale(lang), type: "website", images: [`${SITE.origin}/opengraph-image`] },
  };
}

export default async function ContactPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = tFor(lang);
  const c = COPY[lang] ?? COPY.en;
  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <Breadcrumbs items={[{ name: t.nav.home, href: `/${lang}` }, { name: c.title, href: `/${lang}/contact` }]} />
      <h1 className="text-3xl sm:text-4xl font-black mb-4 tracking-tight">{c.title}</h1>
      <p className="text-muted leading-relaxed text-lg mb-8">{c.intro}</p>
      <h2 className="text-xl font-bold mb-2">{c.fixTitle}</h2>
      <p className="leading-relaxed mb-8">{c.fixBody}</p>
      <h2 className="text-xl font-bold mb-2">{c.adTitle}</h2>
      <p className="leading-relaxed mb-3">{c.adBody}</p>
      <p className="mb-8">
        <Link href={`/${lang}/advertise`} className="text-accent font-semibold hover:underline">{c.adLink} →</Link>
      </p>
      <h2 className="text-xl font-bold mb-2">{c.otherTitle}</h2>
      <p className="leading-relaxed mb-8">{c.otherBody}</p>
      <p className="text-sm text-muted">
        <Link href={`/${lang}/privacy`} className="hover:underline">{c.privacy}</Link>
      </p>
    </div>
  );
}
