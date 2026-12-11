export interface Env {
  B2_KEY_ID: string;
  B2_APPLICATION_KEY: string;
  B2_BUCKET_NAME: string;
  MEDIA_CACHE_TTL_SECONDS?: string;
  ALLOWED_PREFIXES?: string;
  MEDIA_PURGE_SECRET?: string;
}

export interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException?(): void;
}

interface B2Auth {
  apiUrl: string;
  downloadUrl: string;
  authorizationToken: string;
  expiresAt: number;
}

const DEFAULT_ALLOWED_PREFIXES = [
  "adult-card-club/",
  "cards/",
  "avatars/",
  "stories/",
  "seasons/",
  "bots/",
  "packs/",
  "gang/",
  "scenes/",
];

let cachedB2Auth: B2Auth | null = null;

function getAllowedPrefixes(env: Env): string[] {
  const raw = env.ALLOWED_PREFIXES?.trim();
  if (!raw) return DEFAULT_ALLOWED_PREFIXES;
  return raw
    .split(",")
    .map((p) => p.trim().replace(/^\/+/, ""))
    .filter(Boolean);
}

export function validateAndNormalizeObjectKey(rawPath: string, allowedPrefixes: string[]): string | null {
  if (!rawPath || rawPath.includes("\\") || rawPath.includes("\0")) return null;
  const trimmed = rawPath.replace(/^\/+/, "");
  if (!trimmed) return null;

  const segments = trimmed.split("/");
  const decoded: string[] = [];
  for (const seg of segments) {
    if (!seg || seg === "." || seg === "..") return null;
    let part: string;
    try {
      part = decodeURIComponent(seg);
    } catch {
      return null;
    }
    if (!part || part === "." || part === ".." || part.includes("/") || part.includes("\\") || part.includes("\0")) {
      return null;
    }
    decoded.push(part);
  }

  const key = decoded.join("/");
  if (!allowedPrefixes.some((prefix) => key.startsWith(prefix))) {
    return null;
  }
  return key;
}

function encodeObjectKey(key: string): string {
  return key
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

async function authorizeB2(env: Env, forceRefresh = false): Promise<B2Auth> {
  if (!forceRefresh && cachedB2Auth && cachedB2Auth.expiresAt > Date.now() + 60_000) {
    return cachedB2Auth;
  }
  if (!env.B2_KEY_ID || !env.B2_APPLICATION_KEY) {
    throw new Error("B2 credentials are not configured");
  }

  const basic = btoa(`${env.B2_KEY_ID}:${env.B2_APPLICATION_KEY}`);
  const resp = await fetch("https://api.backblazeb2.com/b2api/v2/b2_authorize_account", {
    headers: { Authorization: `Basic ${basic}` },
  });

  if (!resp.ok) {
    throw new Error(`Backblaze authorization failed (${resp.status})`);
  }

  const data = (await resp.json()) as {
    apiUrl: string;
    downloadUrl: string;
    authorizationToken: string;
  };

  cachedB2Auth = {
    apiUrl: data.apiUrl,
    downloadUrl: data.downloadUrl,
    authorizationToken: data.authorizationToken,
    expiresAt: Date.now() + 20 * 60 * 60 * 1000,
  };
  return cachedB2Auth;
}

function getEdgeCache(): Cache | null {
  try {
    if (typeof caches !== "undefined" && "default" in caches) {
      return (caches as unknown as { default: Cache }).default;
    }
  } catch {
    // Cache API unavailable in this runtime
  }
  return null;
}

function buildCacheKey(origin: string, encodedKey: string, versionParam: string | null): Request {
  const versionSuffix = versionParam ? `?v=${encodeURIComponent(versionParam)}` : "";
  return new Request(`${origin}/media/${encodedKey}${versionSuffix}`, { method: "GET" });
}

function buildPublicHeaders(upstream: Response, ttlSeconds: number, cacheStatus: "HIT" | "MISS" | "BYPASS"): Headers {
  const headers = new Headers();
  const copyHeaders = ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"];
  for (const name of copyHeaders) {
    const val = upstream.headers.get(name);
    if (val) headers.set(name, val);
  }
  headers.set("Cache-Control", `public, max-age=${ttlSeconds}, s-maxage=${ttlSeconds}, immutable`);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  headers.set("X-Media-Cache", cacheStatus);
  return headers;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export default {
  async fetch(request: Request, env: Env, ctx: WorkerExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
          "Access-Control-Allow-Headers": "Range, If-None-Match, If-Modified-Since",
          "Access-Control-Max-Age": "86400",
        },
      });
    }

    if (url.pathname === "/health/b2" && request.method === "GET") {
      try {
        await authorizeB2(env);
        return jsonResponse({
          ok: true,
          bucket: env.B2_BUCKET_NAME || "anshul-card-game-assets",
          cacheAvailable: Boolean(getEdgeCache()),
        });
      } catch (err) {
        return jsonResponse(
          { ok: false, error: err instanceof Error ? err.message : "B2 healthcheck failed" },
          503
        );
      }
    }

    if (url.pathname === "/purge" && request.method === "POST") {
      if (!env.MEDIA_PURGE_SECRET) {
        return jsonResponse({ error: "Purge secret not configured" }, 503);
      }
      const authHeader = request.headers.get("Authorization") ?? "";
      if (authHeader !== `Bearer ${env.MEDIA_PURGE_SECRET}`) {
        return jsonResponse({ error: "Unauthorized" }, 401);
      }
      const payload = (await request.json().catch(() => ({}))) as { key?: string };
      const key = validateAndNormalizeObjectKey(String(payload.key ?? ""), getAllowedPrefixes(env));
      if (!key) {
        return jsonResponse({ error: "Invalid object key" }, 400);
      }
      const cache = getEdgeCache();
      const encodedKey = encodeObjectKey(key);
      const deleted = cache ? await cache.delete(buildCacheKey(url.origin, encodedKey, null)) : false;
      return jsonResponse({ purged: deleted, key });
    }

    if (!url.pathname.startsWith("/media/")) {
      return jsonResponse({ error: "Not found" }, 404);
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return jsonResponse({ error: "Method not allowed" }, 405);
    }

    const rawKey = url.pathname.slice("/media/".length);
    const key = validateAndNormalizeObjectKey(rawKey, getAllowedPrefixes(env));
    if (!key) {
      return jsonResponse({ error: "Invalid media path" }, 400);
    }

    const bucketName = env.B2_BUCKET_NAME || "anshul-card-game-assets";
    const encodedKey = encodeObjectKey(key);
    const ttlSeconds = Math.max(60, Number(env.MEDIA_CACHE_TTL_SECONDS ?? 86400) || 86400);
    const range = request.headers.get("Range");
    const versionParam = url.searchParams.get("v");
    const cache = getEdgeCache();
    const cacheKey = buildCacheKey(url.origin, encodedKey, versionParam);

    // 1. Try Cloudflare edge cache for non-range requests
    if (cache && !range) {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const headers = new Headers(cached.headers);
        headers.set("X-Media-Cache", "HIT");
        const ifNoneMatch = request.headers.get("If-None-Match");
        const cachedEtag = headers.get("ETag");
        if (ifNoneMatch && cachedEtag && ifNoneMatch === cachedEtag) {
          return new Response(null, { status: 304, headers });
        }
        return new Response(request.method === "HEAD" ? null : cached.body, {
          status: cached.status,
          headers,
        });
      }
    }

    // 2. Fetch from private Backblaze B2 bucket (retrying once if cached B2 token expired)
    let upstream: Response;
    try {
      let auth = await authorizeB2(env);
      const b2Url = `${auth.downloadUrl}/file/${encodeURIComponent(bucketName)}/${encodedKey}`;
      const fetchHeaders: Record<string, string> = { Authorization: auth.authorizationToken };
      if (range) fetchHeaders.Range = range;

      upstream = await fetch(b2Url, { headers: fetchHeaders });
      if (upstream.status === 401) {
        auth = await authorizeB2(env, true);
        fetchHeaders.Authorization = auth.authorizationToken;
        upstream = await fetch(b2Url, { headers: fetchHeaders });
      }
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : "Backblaze authorization error" },
        502
      );
    }

    // Do not cache 4xx/5xx or partial 206 responses
    if (upstream.status !== 200) {
      if (upstream.status === 206) {
        return new Response(request.method === "HEAD" ? null : upstream.body, {
          status: 206,
          headers: buildPublicHeaders(upstream, ttlSeconds, "BYPASS"),
        });
      }
      const status = upstream.status === 404 ? 404 : upstream.status === 403 ? 403 : 502;
      return jsonResponse({ error: `Media unavailable (${upstream.status})` }, status);
    }

    // 3. Cache successful 200 GET responses in Cloudflare Cache API
    if (request.method === "GET" && cache && !range) {
      const headers = buildPublicHeaders(upstream, ttlSeconds, "MISS");
      const response = new Response(upstream.body, { status: 200, headers });
      const cacheClone = response.clone();
      cacheClone.headers.set("X-Media-Cache", "HIT");
      ctx.waitUntil(cache.put(cacheKey, cacheClone));
      return response;
    }

    const headers = buildPublicHeaders(upstream, ttlSeconds, "BYPASS");
    return new Response(request.method === "HEAD" ? null : upstream.body, {
      status: 200,
      headers,
    });
  },
};
