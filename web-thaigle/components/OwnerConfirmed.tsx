import ownerData from "@/data/owner-confirmed.json";

// Venues whose owners confirmed their listing with us directly (November 2026
// Instagram outreach — see scripts/owner_venues.py). Only "published" entries
// print; a venue that asked to approve its page first stays silent until it
// does. `owner_said` is the owner's own words, shown as a quote, never
// rewritten into a claim of ours.

type Entry = {
  place_id: string;
  instagram: string;
  confirmed_on: string;
  status: string;
  owner_said: string | null;
  channel: string;
};

const BY_ID = new Map(
  (ownerData.venues as Entry[]).filter((v) => v.status === "published").map((v) => [v.place_id, v]),
);

export function ownerConfirmation(placeId: string): Entry | null {
  return BY_ID.get(placeId) ?? null;
}

function monthYear(iso: string): string {
  const [y, m] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function OwnerConfirmed({ placeId }: { placeId: string }) {
  const e = ownerConfirmation(placeId);
  if (!e) return null;
  return (
    <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
      <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
        <span aria-hidden>✓</span>
        Listing confirmed by the venue
      </div>
      <p className="mt-1 text-xs text-emerald-900/80">
        The owners confirmed this listing with Thaigle by {e.channel.toLowerCase()} in {monthYear(e.confirmed_on)}.
        Ratings and rankings are still computed from public Google reviews, the same as every other venue — confirming
        a listing does not change its position.{" "}
        <a
          href={`https://www.instagram.com/${e.instagram}/`}
          rel="nofollow noopener"
          target="_blank"
          className="underline"
        >
          @{e.instagram}
        </a>
      </p>
      {e.owner_said && (
        <blockquote className="mt-3 border-l-2 border-emerald-300 pl-3 text-sm text-emerald-950 whitespace-pre-line">
          {e.owner_said}
          <footer className="mt-1 text-xs text-emerald-800/70">— from the venue</footer>
        </blockquote>
      )}
    </div>
  );
}
