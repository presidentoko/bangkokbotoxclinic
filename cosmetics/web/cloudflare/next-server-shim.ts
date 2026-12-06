// The two things middleware.ts takes from "next/server", for the Worker bundle
// (aliased in wrangler.jsonc). Keeps one copy of the legacy-URL rules.

export class NextResponse extends Response {
  static next(): NextResponse {
    return new NextResponse(null, { headers: { "x-middleware-next": "1" } });
  }
  static redirect(url: URL | string, status = 307): NextResponse {
    return new NextResponse(null, { status, headers: { location: String(url) } });
  }
}

export type NextRequest = { nextUrl: URL & { clone(): URL } };
