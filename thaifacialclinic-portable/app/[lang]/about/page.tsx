import type { Metadata } from "next";
import type { Lang } from "@/lib/types";
import { SUPPORTED_LANGS, SITE } from "@/lib/i18n";
import { CONTACT } from "@/lib/contact";
import Header from "@/components/Header";
import CertificationsBar from "@/components/CertificationsBar";
import PartnerLogosWall from "@/components/PartnerLogosWall";
import TransparencyBadge from "@/components/TransparencyBadge";
import PatientCommunityCount from "@/components/PatientCommunityCount";

export const dynamicParams = false;
export function generateStaticParams() {
  return SUPPORTED_LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: Lang }> }): Promise<Metadata> {
  const { lang } = await params;
  return {
    // 레이아웃 템플릿("%s — SITE.name")이 브랜드를 붙이므로 여기서 또 붙이면 두 번 나온다.
    title: "About",
    description: `${SITE.name} aggregates verified clinic data from 6+ public sources. We never delete reviews. Based in Bangkok, Thailand.`,
    alternates: {
      canonical: `${SITE.origin}/${lang}/about/`,
      languages: {
        ...Object.fromEntries(SUPPORTED_LANGS.map((l) => [l, `${SITE.origin}/${l}/about/`])),
        "x-default": `${SITE.origin}/en/about/`,
      },
    },
  };
}

export default async function AboutPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const { lang } = await params;

  return (
    <>
      <Header lang={lang} />
      <main className="mx-auto max-w-3xl px-4 py-10">
        {/* Hero */}
        <header className="mb-10">
          <div className="text-xs font-black uppercase tracking-widest text-clinic">About us</div>
          <h1 className="mt-1 font-display text-4xl sm:text-5xl font-bold tracking-tighter-display leading-tight">
            Independent hair-transplant directory for Thailand
          </h1>
          <p className="mt-3 text-base text-[rgb(var(--muted))] leading-relaxed">
            Every clinic is ranked from its own Google reviews by a published Trust Score formula. Payment never changes a clinic's score or removes a review; partner clinics that pay us are labelled as partners.
          </p>
        </header>

        {/* Who runs this site — 이름만 공개 (2026-11-05) */}
        <section className="mb-10 rounded-3xl border-2 bg-[rgb(var(--bg-elev))] p-5 sm:p-7" style={{ borderColor: "rgb(var(--border))" }}>
          <div className="flex items-start gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/about-owner-sm.jpg" alt="Yunmin Shin" width={64} height={64} className="h-16 w-16 shrink-0 rounded-full object-cover" />
          <div>
          <div className="text-xs font-black uppercase tracking-widest text-gold-700 dark:text-gold-400">Who runs this site</div>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tighter-display">{CONTACT.owner.name}</h2>
          <p className="text-sm text-[rgb(var(--muted))]">{CONTACT.owner.title}</p>
          <p className="mt-3 text-sm leading-relaxed">
            Korean-born, based in Bangkok. We make money from advertising: clinics can advertise here, every ad is labelled, and advertising never changes a clinic&apos;s Trust Score.
          </p>
          </div>
          </div>
        </section>

        {/* Our story */}
        <section className="mb-12 space-y-4 text-[15px] leading-relaxed">
          <h2 className="font-display text-2xl font-bold tracking-tighter-display">Why we built this</h2>
          <p>
            Bangkok has hundreds of hair-transplant clinics. Korean YouTubers, Saudi influencers, and Singapore tourists all fly here for procedures that cost 1/3 of their home country. But the existing &quot;top 10&quot; lists are pay-to-play. Negative reviews vanish. Clinics buy 5-star reviews in bulk.
          </p>
          <p>
            <strong>{SITE.name}</strong> ranks clinics from data they can&apos;t edit — their own Google reviews — and links real patient discussions from Reddit, Pantip and Naver in its guides. A small number of partner clinics pay us and may be shown first, always labelled as partners; no clinic can pay to raise its Trust Score or hide a review.
          </p>
          <p className="text-sm text-[rgb(var(--muted))]">
            {SITE.parentSubtext}
          </p>
        </section>

        {/* Pledges */}
        <section className="mb-12">
          <TransparencyBadge lang={lang} />
        </section>

        {/* Patient count */}
        <section className="mb-12">
          <PatientCommunityCount />
        </section>

        {/* Certifications */}
        <section className="mb-12">
          <CertificationsBar />
        </section>

        {/* Press */}
        <section className="mb-12 -mx-4">
          <PartnerLogosWall />
        </section>

        {/* Contact */}
        <section className="mb-12">
          <h2 className="font-display text-2xl font-bold tracking-tighter-display mb-4">Reach us</h2>
          <p className="text-sm"><a href={`/${lang}/contact/`} className="font-bold underline">Send us a message</a></p>
        </section>

      </main>
    </>
  );
}
