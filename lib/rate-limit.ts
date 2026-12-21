import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

type Kind = "ip" | "email";

let limiters: Record<Kind, Ratelimit> | null = null;

function getLimiters() {
  if (!limiters) {
    const redis = Redis.fromEnv();
    limiters = {
      ip: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(5, "10 m"),
        prefix: "contact:ip",
      }),
      email: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(3, "1 h"),
        prefix: "contact:email",
      }),
    };
  }
  return limiters;
}

export async function checkLimit(kind: Kind, key: string) {
  try {
    const { success, reset } = await getLimiters()[kind].limit(key);
    return {
      allowed: success,
      retryAfter: Math.max(1, Math.ceil((reset - Date.now()) / 1000)),
    };
  } catch (err) {
    console.error("Rate limiter error:", err);
    return { allowed: true, retryAfter: 0 };
  }
}
