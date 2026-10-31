import { kvRpushOk, kvLrange, kvAvailable } from "./kv";

/**
 * OEM 생산 요청의 저장. lib/leads.ts 와 같은 append-only 리스트 패턴이다 —
 * read-modify-write 를 하면 동시 제출이 서로를 지운다.
 *
 * 왜 요청만 저장하고 견적은 저장하지 않는가: 1 단계의 옥션은 사람이 돌린다.
 * 요청이 들어오면 텔레그램으로 알림이 가고, 공장 5 곳에 LINE 으로 돌리는 것도
 * 견적을 모아 비교표를 만드는 것도 손으로 한다. 공장 계정·크레딧·입찰 마감
 * 같은 구조는 "견적 1 건이 공장에 얼마짜리인가" 를 실측한 뒤에 짜야 한다 —
 * 그 숫자가 없는 채로 테이블을 고정하면 스키마가 사업을 앞질러 간다.
 *
 * 그래서 이 파일은 끝이 아니라 입구다.
 */

export interface OemRequest {
  /** 브랜드(또는 사람) 이름 — 공장에 전달할 때 쓸 호칭. */
  brand: string;
  category: string;
  volume: string;
  quantity: string;
  budget: string;
  packaging: string;
  launch: string;
  channel: string;
  /** 복수 선택 (SERVICES). */
  services: string[];
  /** 자유 입력 — 넣고 싶은/빼고 싶은 성분. */
  ingredients: string;
  note: string;
  contactKind: string;
  contact: string;
  /** 어느 페이지에서 왔는가 — /oem 과 /oem/[vertical] 중 무엇이 요청을 만드나. */
  source: string;
  locale: string;
  ts: string;
}

const LIST_KEY = "oem:requests";

/** 저장됐는지 돌려준다 — 호출부가 "접수했습니다" 를 말해도 되는지 알아야 한다. */
export async function addOemRequest(r: OemRequest): Promise<boolean> {
  return kvRpushOk(LIST_KEY, JSON.stringify(r));
}

export async function getOemRequests(): Promise<OemRequest[]> {
  if (!kvAvailable()) return [];
  const raw = await kvLrange(LIST_KEY, 0, -1);
  return raw
    .map((s) => {
      try {
        return JSON.parse(s) as OemRequest;
      } catch {
        return null;
      }
    })
    .filter((r): r is OemRequest => r !== null);
}
