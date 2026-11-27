"use client";

// The comparison half of /compare-hospitals, rendered in the browser.
//
// The page used to read ?a=&b= on the server, which made it the one
// request-time route on the site. Since 2026-11-27 the site is static files on
// Cloudflare Workers, and a file cannot see its query string — every pairing
// came back as the bare picker. The picker is still prerendered (that is the
// indexable page); a pairing now fetches the two hospitals from /api/hospital.
// Pairings were noindexed anyway, so nothing a crawler reads depends on this.

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import type { HospitalDetail, PackageRow } from "@/lib/db";

type Option = { slug: string; name: string; city: string | null };

function catColor(cat: string | null) {
  const MAP: Record<string, string> = {
    comprehensive: "bg-purple-100 text-purple-800",
    executive: "bg-blue-100 text-blue-800",
    standard: "bg-sky-100 text-sky-800",
    cancer: "bg-rose-100 text-rose-800",
    women: "bg-pink-100 text-pink-800",
    men: "bg-cyan-100 text-cyan-800",
    senior: "bg-amber-100 text-amber-800",
    cardiac: "bg-red-100 text-red-800",
    heart: "bg-red-100 text-red-800",
    basic: "bg-slate-100 text-slate-700",
  };
  return MAP[cat ?? ""] ?? "bg-slate-100 text-slate-600";
}

function Flag({ val }: { val: number | null }) {
  if (val === 1) return <span className="text-emerald-500 font-bold">✓</span>;
  return <span className="text-slate-300">—</span>;
}

function HospitalCol({ h, locale }: { h: HospitalDetail; locale: string }) {
  const cats = [...new Set(h.packages.map((p) => p.category).filter(Boolean))];
  const minPkg = h.packages.reduce((best: PackageRow | null, p) => {
    if (!p.price) return best;
    if (!best || parseFloat(p.price) < parseFloat(best.price ?? "99999999")) return p;
    return best;
  }, null);

  return (
    <div className="flex-1 min-w-0">
      <div className="bg-white border border-slate-200 rounded-xl p-5 mb-4">
        <h2 className="text-lg font-bold text-slate-900 leading-snug mb-1">
          <Link href={`/${locale}/hospital/${h.slug}`} className="hover:text-blue-700">{h.name}</Link>
        </h2>
        {h.city && <p className="text-sm text-slate-500 mb-2">📍 {h.city}</p>}
        <div className="flex flex-wrap gap-2 text-sm mb-3">
          {h.jci === 1 && <span className="bg-blue-100 text-blue-800 text-xs font-bold px-2 py-0.5 rounded uppercase">JCI</span>}
          {h.rating && <span className="text-amber-500 font-semibold">★ {parseFloat(h.rating).toFixed(1)}</span>}
          {h.review_count != null && <span className="text-slate-400 text-xs">{h.review_count.toLocaleString()} reviews</span>}
        </div>
        {h.description && <p className="text-xs text-slate-500 leading-relaxed line-clamp-3">{h.description}</p>}
        <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
          {h.founded_year && <div><span className="text-slate-400">Founded</span><br /><strong>{h.founded_year}</strong></div>}
          {h.bed_count && <div><span className="text-slate-400">Beds</span><br /><strong>{h.bed_count.toLocaleString()}</strong></div>}
          {h.package_count > 0 && <div><span className="text-slate-400">Packages</span><br /><strong>{h.package_count}</strong></div>}
          {minPkg?.price && <div><span className="text-slate-400">From</span><br /><strong className="text-blue-700">฿{parseFloat(minPkg.price).toLocaleString()}</strong></div>}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-4">
        <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3">Package types</p>
        <div className="flex flex-wrap gap-1.5">
          {cats.length === 0 && <span className="text-xs text-slate-400">No priced packages listed</span>}
          {cats.map((c) => (
            <span key={c} className={`text-xs font-medium px-2 py-0.5 rounded-full ${catColor(c)}`}>{c}</span>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">All packages (sorted by price)</p>
        {[...h.packages].sort((a, b) => parseFloat(a.price ?? "9999999") - parseFloat(b.price ?? "9999999")).slice(0, 12).map((pkg) => (
          <div key={pkg.package_id} className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-start justify-between gap-2 mb-2">
              <div>
                <p className="text-sm font-semibold text-slate-800 leading-snug">{pkg.package_name}</p>
                {pkg.category && <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${catColor(pkg.category)}`}>{pkg.category}</span>}
              </div>
              {pkg.price && <p className="font-bold text-blue-700 whitespace-nowrap">฿{parseFloat(pkg.price).toLocaleString()}</p>}
            </div>
            <div className="grid grid-cols-4 gap-1 text-center text-xs">
              {[
                { label: "Blood", val: pkg.has_blood },
                { label: "X-Ray", val: pkg.has_xray },
                { label: "Ultrasound", val: pkg.has_ultrasound },
                { label: "ECG", val: pkg.has_ecg },
                { label: "CT", val: pkg.has_ct },
                { label: "MRI", val: pkg.has_mri },
                { label: "Cancer", val: pkg.has_cancer_marker },
                { label: "Interp.", val: pkg.has_interpreter },
              ].map((f) => (
                <div key={f.label} className="bg-slate-50 rounded py-1">
                  <div className="text-[10px] text-slate-400">{f.label}</div>
                  <Flag val={f.val} />
                </div>
              ))}
            </div>
            {h.checkup_url && (
              <a href={h.checkup_url} target="_blank" rel="noopener noreferrer"
                className="mt-2 block text-center text-xs text-blue-600 hover:underline">
                Book this package →
              </a>
            )}
          </div>
        ))}
        {h.packages.length > 12 && (
          <Link href={`/${locale}/hospital/${h.slug}`} className="block text-center text-sm text-blue-600 hover:underline py-2">
            View all {h.packages.length} packages →
          </Link>
        )}
      </div>
    </div>
  );
}

async function loadHospital(slug: string): Promise<HospitalDetail | null> {
  const res = await fetch(`/api/hospital?slug=${encodeURIComponent(slug)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

type State =
  | { kind: "picker"; a: string; b: string; missing: string[] }
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; a: HospitalDetail; b: HospitalDetail };

export default function CompareHospitals({
  locale, options, children,
}: {
  locale: string;
  options: Option[];
  children: ReactNode; // the prerendered picker copy (popular pairs etc.)
}) {
  const [state, setState] = useState<State>({ kind: "picker", a: "", b: "", missing: [] });

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const a = q.get("a") ?? "";
    const b = q.get("b") ?? "";
    if (!a || !b) {
      setState({ kind: "picker", a, b, missing: [] });
      return;
    }
    setState({ kind: "loading" });
    let live = true;
    Promise.all([loadHospital(a), loadHospital(b)])
      .then(([ha, hb]) => {
        if (!live) return;
        if (ha && hb) {
          setState({ kind: "ready", a: ha, b: hb });
          document.title = `Compare ${ha.name} vs ${hb.name} — Health Check-Up Packages`;
        } else {
          setState({ kind: "picker", a: ha ? a : "", b: hb ? b : "", missing: [!ha && a, !hb && b].filter(Boolean) as string[] });
        }
      })
      .catch(() => live && setState({ kind: "error" }));
    return () => { live = false; };
  }, []);

  if (state.kind === "loading") {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-slate-400 text-sm">Loading comparison…</div>;
  }
  if (state.kind === "error") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-slate-500">
        The comparison could not be loaded. Please try again.
      </div>
    );
  }
  if (state.kind === "ready") {
    const { a, b } = state;
    return (
      <div className="mx-auto max-w-6xl px-4 py-8">
        <nav className="text-sm text-slate-400 mb-6 flex items-center gap-2 flex-wrap">
          <Link href={`/${locale}`} className="hover:text-blue-600">Home</Link>
          <span>›</span>
          <Link href={`/${locale}/hospital`} className="hover:text-blue-600">Hospitals</Link>
          <span>›</span>
          <a href={`/${locale}/compare-hospitals`} className="hover:text-blue-600">Compare</a>
        </nav>
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900 mb-2">
          {a.name} <span className="text-slate-400 font-normal">vs</span> {b.name}
        </h1>
        <p className="text-slate-500 text-sm mb-8">Side-by-side comparison of health check-up packages. Real prices, no ads.</p>
        <div className="flex flex-col md:flex-row gap-6 items-start">
          <HospitalCol h={a} locale={locale} />
          <div className="hidden md:flex flex-col items-center pt-8 shrink-0">
            <div className="w-px h-full bg-slate-200 relative">
              <span className="absolute top-4 left-1/2 -translate-x-1/2 bg-white border border-slate-200 text-slate-500 text-xs font-bold px-2 py-1 rounded-full">VS</span>
            </div>
          </div>
          <HospitalCol h={b} locale={locale} />
        </div>
      </div>
    );
  }

  // Picker. A plain GET form, so it works before hydration too.
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      {children}
      <form method="get" action={`/${locale}/compare-hospitals`} className="bg-white border border-slate-200 rounded-xl p-5 mb-8">
        <p className="text-sm font-semibold text-slate-600 mb-3">Choose any two hospitals</p>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 items-center">
          <select name="a" required defaultValue={state.a} key={`a-${state.a}`}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white">
            <option value="" disabled>First hospital…</option>
            {options.map((o) => <option key={o.slug} value={o.slug}>{o.name}{o.city ? ` — ${o.city}` : ""}</option>)}
          </select>
          <span className="text-center text-xs font-bold text-slate-400">VS</span>
          <select name="b" required defaultValue={state.b} key={`b-${state.b}`}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white">
            <option value="" disabled>Second hospital…</option>
            {options.map((o) => <option key={o.slug} value={o.slug}>{o.name}{o.city ? ` — ${o.city}` : ""}</option>)}
          </select>
        </div>
        <button type="submit" className="mt-4 w-full bg-blue-600 text-white font-semibold px-5 py-2.5 rounded-xl hover:bg-blue-700 transition-colors">
          Compare →
        </button>
        {state.missing.map((s) => (
          <p key={s} className="text-red-400 text-sm mt-3">Hospital &quot;{s}&quot; not found.</p>
        ))}
      </form>
      <div>
        <Link href={`/${locale}/hospital`} className="bg-slate-100 text-slate-700 font-semibold px-5 py-2.5 rounded-xl hover:bg-slate-200 transition-colors inline-block">
          Browse all hospitals →
        </Link>
      </div>
    </div>
  );
}
