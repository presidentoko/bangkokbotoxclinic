// 구글 지도에서 긁은 주소 문자열 정리 (2026-11-17, 사장님 점검 8번).
// 다른 로케일 브라우저로 긁힌 행에 일본·중국 우편 표기가 섞여 들어온다:
//   "〒81180 Krabi, …"  /  "… 1F邮政编码: 10220"  /  "…, 郵區編號: 10400"
// 그리고 눈에 안 보이는 글자(아이콘 폰트 PUA, 폭 0 공백)가 구조화 데이터로 샌다.

export function normalizeAddress(raw) {
  let s = String(raw ?? "");
  // 아이콘 폰트 글리프(PUA) — 733/734곳 주소 맨 앞에 붙어 있었다(build-data 옛 주석).
  s = s.replace(/[\u{E000}-\u{F8FF}]/gu, "");
  // 폭 0 공백·BOM·word joiner
  s = s.replace(/[​-‍⁠﻿]/g, "");
  // 우편번호 표기: 〒, 邮政编码, 郵區編號, 郵便番号, 우편번호 (콜론 포함)
  s = s.replace(/〒\s*/g, "");
  s = s.replace(/(?:邮政编码|郵政編碼|郵區編號|郵便番号|우편번호)\s*[:：]?\s*/g, " ");
  // 전각 문장부호 → 반각
  s = s.replace(/／/g, "/").replace(/（/g, "(").replace(/）/g, ")").replace(/，/g, ", ").replace(/：/g, ":");
  // 공백 정리, 남은 쉼표 찌꺼기 정리
  s = s.replace(/[\s ]+/g, " ");
  s = s.replace(/\s+,/g, ",").replace(/,(?:\s*,)+/g, ",").replace(/^[\s,]+|[\s,]+$/g, "");
  return s;
}
