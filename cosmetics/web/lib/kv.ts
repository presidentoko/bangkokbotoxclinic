// Redis client using REDIS_URL env var (set automatically by Vercel Redis integration).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
import { createClient } from "redis";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _client: any = null;
let _connecting = false;

async function getClient(): Promise<any | null> {
  if (!process.env.REDIS_URL) return null;
  if (_client?.isReady) return _client;
  if (_connecting) {
    await new Promise((r) => setTimeout(r, 200));
    return _client?.isReady ? _client : null;
  }
  _connecting = true;
  try {
    const c = createClient({ url: process.env.REDIS_URL });
    c.on("error", () => {});
    await c.connect();
    _client = c;
  } catch {
    _client = null;
  } finally {
    _connecting = false;
  }
  return _client?.isReady ? _client : null;
}

export function kvAvailable() {
  return !!process.env.REDIS_URL;
}

export async function kvHgetall(key: string): Promise<Record<string, string>> {
  const r = await getClient();
  if (!r) return {};
  try {
    return (await r.hGetAll(key)) ?? {};
  } catch {
    return {};
  }
}

export async function kvHset(key: string, field: string, value: string) {
  const r = await getClient();
  if (!r) return;
  try {
    await r.hSet(key, field, value);
  } catch {}
}

export async function kvHdel(key: string, field: string) {
  const r = await getClient();
  if (!r) return;
  try {
    await r.hDel(key, field);
  } catch {}
}

export async function kvGet(key: string): Promise<string | null> {
  const r = await getClient();
  if (!r) return null;
  try {
    return await r.get(key);
  } catch {
    return null;
  }
}

export async function kvSet(key: string, value: string) {
  const r = await getClient();
  if (!r) return;
  try {
    await r.set(key, value);
  } catch {}
}

export async function kvRpush(key: string, value: string) {
  const r = await getClient();
  if (!r) return;
  try {
    await r.rPush(key, value);
  } catch {}
}

/**
 * rPush 와 같지만 **성공했는지 알려준다.**
 *
 * kvRpush 는 Redis 가 없을 때 조용히 통과하고 에러도 삼킨다. 그게 맞는
 * 경우도 있다 — 뉴스레터 리드 하나가 유실되는 것과 500 을 돌려주는 것 중에는
 * 전자가 낫다. 하지만 "접수했습니다" 를 화면에 띄우는 쪽은 그렇지 않다.
 * 저장이 안 됐는데 접수됐다고 말하면 그건 조용한 데이터 손실이다.
 */
export async function kvRpushOk(key: string, value: string): Promise<boolean> {
  const r = await getClient();
  if (!r) return false;
  try {
    await r.rPush(key, value);
    return true;
  } catch {
    return false;
  }
}

export async function kvLrange(key: string, start: number, stop: number): Promise<string[]> {
  const r = await getClient();
  if (!r) return [];
  try {
    return (await r.lRange(key, start, stop)) ?? [];
  } catch {
    return [];
  }
}

export async function kvHincrby(key: string, field: string, by = 1): Promise<void> {
  const r = await getClient();
  if (!r) return;
  try {
    await r.hIncrBy(key, field, by);
  } catch {}
}

export async function kvSadd(key: string, member: string): Promise<void> {
  const r = await getClient();
  if (!r) return;
  try {
    await r.sAdd(key, member);
  } catch {}
}

export async function kvSmembers(key: string): Promise<string[]> {
  const r = await getClient();
  if (!r) return [];
  try {
    return (await r.sMembers(key)) ?? [];
  } catch {
    return [];
  }
}
