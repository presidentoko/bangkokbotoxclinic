import type { Metadata } from "next";
import type { Lang } from "@/lib/types";
import { SUPPORTED_LANGS, SITE } from "@/lib/i18n";
import Header from "@/components/Header";
import ContactForm from "@/components/ContactForm";
import EmergencyContactsBar from "@/components/EmergencyContactsBar";

export const dynamicParams = false;
export function generateStaticParams() {
  return SUPPORTED_LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: Lang }> }): Promise<Metadata> {
  const { lang } = await params;
  return {
    // 레이아웃 템플릿("%s — SITE.name")이 브랜드를 붙이므로 여기서 또 붙이면 두 번 나온다.
    title: "Contact",
    description: `Send ${SITE.name} a message through our contact form.`,
    alternates: {
      canonical: `${SITE.origin}/${lang}/contact/`,
      languages: {
        ...Object.fromEntries(SUPPORTED_LANGS.map((l) => [l, `${SITE.origin}/${l}/contact/`])),
        "x-default": `${SITE.origin}/en/contact/`,
      },
    },
  };
}

const COPY: Record<Lang, { head: string; sub: string }> = {
  en: { head: "Contact us", sub: "Send us a message. It goes straight to our team and we reply to the email you give us." },
  ko: { head: "문의하기", sub: "메시지를 남겨 주세요. 담당자에게 바로 전달되며, 남겨 주신 이메일로 답변드립니다." },
  th: { head: "ติดต่อเรา", sub: "ส่งข้อความถึงเรา ข้อความจะถึงทีมงานโดยตรง และเราจะตอบกลับทางอีเมลที่คุณให้ไว้" },
  zh: { head: "联系我们", sub: "给我们留言，信息会直接送到团队，我们会通过您留下的邮箱回复。" },
  ar: { head: "تواصل معنا", sub: "أرسل لنا رسالة وستصل مباشرة إلى فريقنا وسنرد على بريدك." },
};

export default async function ContactPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const { lang } = await params;
  const t = COPY[lang] || COPY.en;

  return (
    <>
      <Header lang={lang} />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <header className="mb-8">
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tighter-display">{t.head}</h1>
          <p className="mt-2 text-base text-[rgb(var(--muted))]">{t.sub}</p>
        </header>

        <section className="mb-10">
          <ContactForm lang={lang} />
        </section>

        {/* Emergency / safety */}
        <section className="mb-10">
          <EmergencyContactsBar />
        </section>
      </main>
    </>
  );
}
