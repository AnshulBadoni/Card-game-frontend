const DEFAULT_MEDIA_CDN_URL = "https://adult-card-media.anshulbadoni359.workers.dev";

const ALLOWED_B2_KEY_PREFIXES = [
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

const B2_BUCKET_NAME = "anshul-card-game-assets";

export function getMediaCdnBaseUrl(): string {
  const configured =
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_MEDIA_CDN_URL ?? DEFAULT_MEDIA_CDN_URL;
  return configured.replace(/\/+$/, "");
}

export function normalizeMediaObjectKey(raw: string): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim().replace(/^\/+/, "");
  if (!trimmed || trimmed.includes("\\") || trimmed.includes("\0")) return null;

  const segments = trimmed.split("/");
  const decoded: string[] = [];
  for (const seg of segments) {
    if (!seg || seg === "." || seg === "..") return null;
    let part = seg;
    try {
      part = decodeURIComponent(seg);
    } catch {
      return null;
    }
    if (
      !part ||
      part === "." ||
      part === ".." ||
      part.includes("/") ||
      part.includes("\\") ||
      part.includes("\0")
    ) {
      return null;
    }
    decoded.push(part);
  }
  return decoded.join("/");
}

function encodeObjectKey(key: string): string {
  return key
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

export function extractMediaObjectKey(value: string, cdnBase = getMediaCdnBaseUrl()): string | null {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // Bare object key (e.g. "cards/season1/hero.webp" or "adult-card-club/image/...")
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed) && !trimmed.startsWith("/")) {
    const candidate = normalizeMediaObjectKey(trimmed.split("?")[0]);
    return candidate && ALLOWED_B2_KEY_PREFIXES.some((p) => candidate.startsWith(p))
      ? candidate
      : null;
  }

  // Root-relative legacy proxy path "/api/media/<key>"
  if (trimmed.startsWith("/api/media/")) {
    return normalizeMediaObjectKey(trimmed.slice("/api/media/".length).split("?")[0]);
  }

  try {
    const parsed = new URL(trimmed);

    // 1. Backblaze B2 native or S3 URL
    if (parsed.hostname.endsWith("backblazeb2.com")) {
      const marker = "/file/";
      const markerIndex = parsed.pathname.indexOf(marker);
      if (markerIndex >= 0) {
        const rest = parsed.pathname.slice(markerIndex + marker.length);
        const firstSlash = rest.indexOf("/");
        if (firstSlash < 0) return null;
        return normalizeMediaObjectKey(rest.slice(firstSlash + 1));
      }
      if (parsed.hostname.startsWith("s3.") || parsed.hostname.includes(".s3.")) {
        const pathNoSlash = parsed.pathname.replace(/^\/+/, "");
        if (pathNoSlash.startsWith(`${B2_BUCKET_NAME}/`)) {
          return normalizeMediaObjectKey(pathNoSlash.slice(B2_BUCKET_NAME.length + 1));
        }
        return normalizeMediaObjectKey(pathNoSlash);
      }
      return null;
    }

    // 2. Cloudflare Worker CDN URL
    const cdnHost = cdnBase ? new URL(cdnBase).hostname : "";
    if ((cdnHost && parsed.hostname === cdnHost) || parsed.hostname.endsWith(".workers.dev")) {
      if (parsed.pathname.startsWith("/media/")) {
        return normalizeMediaObjectKey(parsed.pathname.slice("/media/".length));
      }
    }

    // 3. Full legacy /api/media/ proxy URL
    const proxyMarker = "/api/media/";
    const proxyIdx = parsed.pathname.indexOf(proxyMarker);
    if (proxyIdx >= 0) {
      return normalizeMediaObjectKey(parsed.pathname.slice(proxyIdx + proxyMarker.length));
    }

    return null;
  } catch {
    return null;
  }
}

export function resolveMediaUrl(
  value: string | null | undefined,
  cdnBase = getMediaCdnBaseUrl()
): string {
  if (!value || typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";

  const key = extractMediaObjectKey(trimmed, cdnBase);
  if (!key) return trimmed;

  const cleanCdn = cdnBase.replace(/\/+$/, "");
  if (!cleanCdn) return trimmed;
  return `${cleanCdn}/media/${encodeObjectKey(key)}`;
}
