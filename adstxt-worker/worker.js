// ads.txt 전용 작은 Worker (2026-12-29, 애드센스 준비, 포메).
// bangkokbestclinic·bangkokbotoxclinic 본 Worker 는 라이브에 미커밋 변경이 섞여 있어
// 지금 재빌드하면 기능이 되돌아간다. 그래서 /ads.txt 한 경로만 이 Worker 가 응답한다.
// 본 Worker 를 다음에 깨끗하게 배포할 때 public/ads.txt 가 들어가므로 이 Worker 는 그때 꺼도 된다.
const ADS_TXT = "google.com, pub-7308941037330924, DIRECT, f08c47fec0942fa0\n";
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname !== "/ads.txt") return fetch(request);
    return new Response(request.method === "HEAD" ? null : ADS_TXT, {
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
    });
  },
};
