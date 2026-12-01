// Course URL slugs. 2026-12-01: course pages moved from /course/<Google place
// id> to /course/<name-slug>; the map is frozen in data/course_slugs.json by
// scripts/build_course_slugs.py so a URL never moves once issued. A course the
// script has not seen yet falls back to its id, which still resolves.
// The old id URLs 308 to the slug from app/course/[id]/page.tsx.

import SLUGS from "@/data/course_slugs.json";

const BY_ID = SLUGS as Record<string, string>;
const BY_SLUG = new Map(Object.entries(BY_ID).map(([id, slug]) => [slug, id]));

export function courseSlug(id: string): string {
  return BY_ID[id] ?? id;
}

export function coursePath(id: string): string {
  return `/course/${courseSlug(id)}`;
}

/** The course id a URL segment names, if it is a slug. */
export function courseIdForSlug(slug: string): string | undefined {
  return BY_SLUG.get(slug);
}
