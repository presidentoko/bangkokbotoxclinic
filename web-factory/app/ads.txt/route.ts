// ads.txt — 애드센스가 "이 사이트의 광고 판매자는 이 pub ID" 를 확인하는 파일.
// NEXT_PUBLIC_ADSENSE_CLIENT (ca-pub-…) 하나로 로더·슬롯·ads.txt 가 같이 켜진다.
// 2026-11-27 이전엔 이 파일이 없어서 /ads.txt 가 404 였다.
export const dynamic = "force-static";

export function GET() {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT || "";
  const pub = client.replace(/^ca-/, "");
  const body = pub.startsWith("pub-") ? `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n` : "";
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
