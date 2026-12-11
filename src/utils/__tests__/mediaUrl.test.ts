import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { extractMediaObjectKey, resolveMediaUrl } from "../mediaUrl";
import worker, { validateAndNormalizeObjectKey, type WorkerExecutionContext } from "../../../cloudflare-worker/src/index";

const CDN = "https://adult-card-media.anshulbadoni359.workers.dev";

describe("mediaUrl utility", () => {
  it("converts existing Backblaze B2 native and S3 URLs to Cloudflare Worker URLs", () => {
    expect(
      resolveMediaUrl(
        "https://f003.backblazeb2.com/file/anshul-card-game-assets/adult-card-club/image/2026-12-01/abc-hero.webp",
        CDN
      )
    ).toBe(`${CDN}/media/adult-card-club/image/2026-12-01/abc-hero.webp`);

    expect(
      resolveMediaUrl(
        "https://s3.eu-central-003.backblazeb2.com/anshul-card-game-assets/cards/season1/hero.webp",
        CDN
      )
    ).toBe(`${CDN}/media/cards/season1/hero.webp`);
  });

  it("converts bare B2 object keys and legacy /api/media/ proxy URLs", () => {
    expect(resolveMediaUrl("cards/season1/hero.webp", CDN)).toBe(
      `${CDN}/media/cards/season1/hero.webp`
    );
    expect(
      resolveMediaUrl(
        "https://card-game-backend.vercel.app/api/media/adult-card-club/image/test.png?expires=9999999999&sig=abc",
        CDN
      )
    ).toBe(`${CDN}/media/adult-card-club/image/test.png`);
  });

  it("preserves external URLs and local public assets untouched", () => {
    expect(resolveMediaUrl("https://cdn.theporndb.net/performer/123.jpg", CDN)).toBe(
      "https://cdn.theporndb.net/performer/123.jpg"
    );
    expect(resolveMediaUrl("/streets/place_1.png", CDN)).toBe("/streets/place_1.png");
    expect(resolveMediaUrl("data:image/png;base64,AAA", CDN)).toBe("data:image/png;base64,AAA");
  });

  it("handles null, empty, and traversal paths safely", () => {
    expect(resolveMediaUrl(null, CDN)).toBe("");
    expect(resolveMediaUrl(undefined, CDN)).toBe("");
    expect(resolveMediaUrl("   ", CDN)).toBe("");
    expect(extractMediaObjectKey("cards/../secret.png", CDN)).toBeNull();
    expect(extractMediaObjectKey("cards\\secret.png", CDN)).toBeNull();
  });

  it("encodes spaces and special characters once without double encoding or double /media/", () => {
    expect(resolveMediaUrl("cards/season 1/my hero (1).webp", CDN)).toBe(
      `${CDN}/media/cards/season%201/my%20hero%20(1).webp`
    );
    expect(
      resolveMediaUrl(`${CDN}/media/cards/season%201/my%20hero%20(1).webp`, CDN)
    ).toBe(`${CDN}/media/cards/season%201/my%20hero%20(1).webp`);
  });
});

describe("Cloudflare Worker media handler & caching", () => {
  const originalFetch = globalThis.fetch;
  const originalCaches = (globalThis as unknown as { caches?: unknown }).caches;

  let cacheStore: Map<string, Response>;
  let fetchMock: ReturnType<typeof vi.fn>;

  const env = {
    B2_KEY_ID: "test-key-id",
    B2_APPLICATION_KEY: "test-app-key",
    B2_BUCKET_NAME: "anshul-card-game-assets",
    MEDIA_CACHE_TTL_SECONDS: "86400",
    MEDIA_PURGE_SECRET: "purge-secret-123",
  };

  const ctx: WorkerExecutionContext = {
    waitUntil: (p: Promise<unknown>) => {
      void p;
    },
    passThroughOnException: () => {},
  };

  beforeEach(() => {
    cacheStore = new Map<string, Response>();
    (globalThis as unknown as { caches: unknown }).caches = {
      default: {
        match: async (req: Request | string) => {
          const key = typeof req === "string" ? req : req.url;
          const hit = cacheStore.get(key);
          return hit ? hit.clone() : undefined;
        },
        put: async (req: Request | string, res: Response) => {
          const key = typeof req === "string" ? req : req.url;
          cacheStore.set(key, res.clone());
        },
        delete: async (req: Request | string) => {
          const key = typeof req === "string" ? req : req.url;
          return cacheStore.delete(key);
        },
      },
    };
    fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    (globalThis as unknown as { caches?: unknown }).caches = originalCaches;
    vi.restoreAllMocks();
  });

  it("rejects path traversal and disallowed prefixes", () => {
    expect(validateAndNormalizeObjectKey("cards/../private.png", ["cards/"])).toBeNull();
    expect(validateAndNormalizeObjectKey("private/secret.png", ["cards/"])).toBeNull();
    expect(validateAndNormalizeObjectKey("cards/season1/hero.webp", ["cards/"])).toBe(
      "cards/season1/hero.webp"
    );
  });

  it("returns MISS on first GET, caches 200 response, and returns HIT on second GET and HEAD without hitting B2", async () => {
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("b2_authorize_account")) {
        return new Response(
          JSON.stringify({
            apiUrl: "https://api003.backblazeb2.com",
            downloadUrl: "https://f003.backblazeb2.com",
            authorizationToken: "b2-secret-token",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response("PNGDATA", {
        status: 200,
        headers: { "Content-Type": "image/png", "Content-Length": "7" },
      });
    });

    const req1 = new Request(`${CDN}/media/cards/season1/hero.webp`, { method: "GET" });
    const res1 = await worker.fetch(req1, env, ctx);
    expect(res1.status).toBe(200);
    expect(res1.headers.get("X-Media-Cache")).toBe("MISS");
    expect(res1.headers.get("Cache-Control")).toBe("public, max-age=86400, s-maxage=86400, immutable");
    expect(res1.headers.get("Authorization")).toBeNull();
    expect(await res1.text()).toBe("PNGDATA");

    const callsAfterMiss = fetchMock.mock.calls.length;

    const req2 = new Request(`${CDN}/media/cards/season1/hero.webp`, { method: "GET" });
    const res2 = await worker.fetch(req2, env, ctx);
    expect(res2.status).toBe(200);
    expect(res2.headers.get("X-Media-Cache")).toBe("HIT");
    expect(await res2.text()).toBe("PNGDATA");
    expect(fetchMock.mock.calls.length).toBe(callsAfterMiss);

    const headReq = new Request(`${CDN}/media/cards/season1/hero.webp`, { method: "HEAD" });
    const headRes = await worker.fetch(headReq, env, ctx);
    expect(headRes.status).toBe(200);
    expect(headRes.headers.get("X-Media-Cache")).toBe("HIT");
    expect(headRes.body).toBeNull();
    expect(fetchMock.mock.calls.length).toBe(callsAfterMiss);
  });

  it("does not cache 404 missing objects or B2 upstream failures", async () => {
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("b2_authorize_account")) {
        return new Response(
          JSON.stringify({
            apiUrl: "https://api003.backblazeb2.com",
            downloadUrl: "https://f003.backblazeb2.com",
            authorizationToken: "b2-secret-token",
          }),
          { status: 200 }
        );
      }
      return new Response("Not Found", { status: 404 });
    });

    const res404 = await worker.fetch(
      new Request(`${CDN}/media/cards/missing.webp`, { method: "GET" }),
      env,
      ctx
    );
    expect(res404.status).toBe(404);
    expect(cacheStore.size).toBe(0);
  });

  it("invalidates cache via authenticated POST /purge and rejects unauthorized purge", async () => {
    cacheStore.set(
      `${CDN}/media/cards/season1/hero.webp`,
      new Response("OLD", { status: 200 })
    );

    const unauth = await worker.fetch(
      new Request(`${CDN}/purge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "cards/season1/hero.webp" }),
      }),
      env,
      ctx
    );
    expect(unauth.status).toBe(401);
    expect(cacheStore.size).toBe(1);

    const ok = await worker.fetch(
      new Request(`${CDN}/purge`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer purge-secret-123",
        },
        body: JSON.stringify({ key: "cards/season1/hero.webp" }),
      }),
      env,
      ctx
    );
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ purged: true, key: "cards/season1/hero.webp" });
    expect(cacheStore.size).toBe(0);
  });
});
