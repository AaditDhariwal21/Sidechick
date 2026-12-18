// How many messages one connection may send. A token bucket: it holds up to
// `burst` messages and refills at `perSecond`. Normal play stays far below it:
// even answering 14 cards as fast as thumbs allow is 14 messages in a few
// seconds. It only stops a script flooding the server.

export interface RateLimit {
  burst: number;
  perSecond: number;
}

export const MESSAGE_LIMIT: RateLimit = { burst: 40, perSecond: 8 };

/** Returns a check to call for each message: true lets it through. */
export function messageBucket(limit: RateLimit, now: () => number = Date.now): () => boolean {
  let tokens = limit.burst;
  let last = now();
  return () => {
    const time = now();
    tokens = Math.min(limit.burst, tokens + ((time - last) / 1000) * limit.perSecond);
    last = time;
    if (tokens < 1) return false;
    tokens -= 1;
    return true;
  };
}
