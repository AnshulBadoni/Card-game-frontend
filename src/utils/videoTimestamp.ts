export interface ParsedVideoUrl {
  baseUrl: string;
  startSeconds: number;
}

export function parseStartTimeInput(raw: string): number {
  const s = raw.trim();
  if (!s) return 0;
  if (s.includes(":")) {
    const parts = s.split(":").map((p) => Number(p.trim()));
    if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
    if (parts.length === 2) return Math.floor(parts[0] * 60 + parts[1]);
    if (parts.length === 3) return Math.floor(parts[0] * 3600 + parts[1] * 60 + parts[2]);
  }
  const matchHm = s.match(/^(?:(\d+)m)?(\d+)s?$/i);
  if (matchHm && (matchHm[1] || s.toLowerCase().endsWith("s"))) {
    const m = Number(matchHm[1] ?? 0);
    const sec = Number(matchHm[2] ?? 0);
    return Math.max(0, Math.floor(m * 60 + sec));
  }
  const num = Number(s);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

export function parseVideoUrlAndStart(rawUrl: string): ParsedVideoUrl {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return { baseUrl: "", startSeconds: 0 };

  let startSeconds = 0;
  let baseUrl = trimmed;

  const hashIdx = trimmed.indexOf("#");
  if (hashIdx !== -1) {
    const hash = trimmed.slice(hashIdx + 1);
    const tMatch = hash.match(/(?:^|&)t=([^&]+)/i);
    if (tMatch?.[1]) {
      startSeconds = parseStartTimeInput(tMatch[1]);
      const cleanedHash = hash
        .split("&")
        .filter((part) => !/^t=/i.test(part))
        .join("&");
      baseUrl = cleanedHash
        ? `${trimmed.slice(0, hashIdx)}#${cleanedHash}`
        : trimmed.slice(0, hashIdx);
    }
  }

  if (startSeconds === 0) {
    try {
      const u = new URL(baseUrl);
      const qStart = u.searchParams.get("start") ?? u.searchParams.get("t");
      if (qStart) {
        startSeconds = parseStartTimeInput(qStart);
      }
    } catch {
      // Relative or partial URL; ignore query parsing
    }
  }

  return { baseUrl, startSeconds };
}

export function encodeVideoUrlWithStart(rawUrl: string, startSeconds: number): string {
  const { baseUrl } = parseVideoUrlAndStart(rawUrl);
  if (!baseUrl) return "";
  const sec = Math.max(0, Math.floor(Number(startSeconds) || 0));
  if (sec <= 0) return baseUrl;
  return baseUrl.includes("#") ? `${baseUrl}&t=${sec}` : `${baseUrl}#t=${sec}`;
}
