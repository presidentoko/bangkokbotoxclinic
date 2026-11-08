import raw from '@/data/review-prices.json'

/**
 * What owners say they paid, from Google reviews that name an amount.
 *
 * Built by petvet/review_prices.py from hand labels: every review in the
 * 2026-10-16 export that contains an amount in baht was read, and the amount
 * tied to the item it paid for. Totals for unnamed treatment are not labelled.
 * Reviews before `since` are dropped. A median is published only where at
 * least `min_for_median` owners reported the same item; below that the page
 * lists the reports.
 *
 * These are owners' bills, not price lists: one cat neuter at 1,490 included a
 * blood test, another at 850 did not, and the note says which when the owner
 * did. Read them next to the clinics' published prices, not instead of them.
 */
export interface ReviewPrice {
  hospital: string
  price: number
  note?: string
  stars: number
  date: string
  quote: string
}

export interface ReviewPriceService {
  label: string
  n: number
  min: number
  max: number
  median?: number
  items: ReviewPrice[]
}

export interface BillMismatch {
  hospital: string
  stars: number
  date: string
  quote: string
}

const file = raw as {
  source: string
  since: string
  reviews_with_amount: number
  min_for_median: number
  services: Record<string, ReviewPriceService>
  bill_mismatch: BillMismatch[]
}

export const REVIEW_PRICES_SINCE = file.since
export const REVIEWS_WITH_AMOUNT = file.reviews_with_amount
export const MIN_FOR_MEDIAN = file.min_for_median

export function reviewPriceServices(): Array<[string, ReviewPriceService]> {
  return Object.entries(file.services)
}

export function billMismatches(): BillMismatch[] {
  return file.bill_mismatch
}

/** The labelled reports for one clinic, each with its service and that service's summary. */
export function getReviewPrices(hospitalId: string): Array<{ key: string; s: ReviewPriceService; r: ReviewPrice }> {
  const out: Array<{ key: string; s: ReviewPriceService; r: ReviewPrice }> = []
  for (const [key, s] of Object.entries(file.services)) {
    for (const r of s.items) if (r.hospital === hospitalId) out.push({ key, s, r })
  }
  return out
}
