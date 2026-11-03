import Link from "next/link";
import type { Restaurant } from "@/lib/types";
import { platformGap, areaOf } from "@/lib/insights";

/** 홈 첫 화면: 구글은 높게, 현지(Wongnai)는 낮게 매긴 식당. 이 사이트만 보여줄 수 있는 대비. */
export function SplitShowcase({ restaurants, scope }: { restaurants: Restaurant[]; scope?: string }) {
  const p = platformGap(restaurants);
  const total = p.googleHigher.length + p.localHigher.length;
  const rows = p.googleHigher.slice(0, scope ? 3 : 6);
  if (rows.length < (scope ? 1 : 3)) return null;
  return (
    <section className="mb-12">
      <div className="flex items-end justify-between gap-4 flex-wrap mb-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-orange-600 mb-1">Only here</div>
          <h2 className={scope ? "text-lg font-black tracking-tight" : "text-2xl md:text-3xl font-black tracking-tight"}>
            {scope ? `In ${scope}: Google says great, Thai diners disagree` : "Google says great. Thai diners say otherwise."}
          </h2>
          <p className="text-sm text-[var(--muted)] mt-1 max-w-2xl">
            {total} restaurants where the Google score and Thailand&apos;s own Wongnai score differ by 0.6★ or more
            (checked against {p.compared} rated on both). Ratings counts shown — nothing here is a guess.
          </p>
        </div>
        <Link prefetch={false} href="/insights/google-vs-wongnai" className="text-sm font-semibold underline hover:text-[var(--accent)]">
          See all {total} →
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((x) => (
          <Link prefetch={false}
            key={x.r.id}
            href={`/restaurant/${x.r.id}`}
            className="block rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 hover:border-[var(--accent)] transition"
          >
            <div className="font-bold leading-snug mb-0.5">{x.r.name}</div>
            <div className="text-xs text-[var(--muted)] mb-3">{areaOf(x.r) ?? x.r.city_label}</div>
            <div className="flex items-center gap-3">
              <div>
                <div className="text-2xl font-black">{x.google.toFixed(1)}★</div>
                <div className="text-xs text-[var(--muted)]">Google · {x.googleN.toLocaleString("en-US")}</div>
              </div>
              <div className="text-[var(--muted)]">vs</div>
              <div>
                <div className="text-2xl font-black text-red-600">{x.local.toFixed(1)}★</div>
                <div className="text-xs text-[var(--muted)]">Wongnai · {x.localN.toLocaleString("en-US")}</div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
