import React, { useState } from "react";
import {
  Check,
  Copy,
  KeyRound,
  Play,
  Terminal,
} from "lucide-react";

interface TpdbApiTesterProps {
  token: string;
  onSaveToken: (token: string) => void;
  onToast: (msg: string) => void;
}

const PRESETS: { label: string; method: "GET" | "POST"; path: string }[] = [
  { label: "Search Performers", method: "GET", path: "/performers?q=angela+white" },
  { label: "Performer Detail", method: "GET", path: "/performers/1" },
  { label: "Search Scenes", method: "GET", path: "/scenes?q=angela+white" },
  { label: "Scene Detail", method: "GET", path: "/scenes/1" },
  { label: "Search Movies", method: "GET", path: "/movies?q=velvet" },
  { label: "Search Studios", method: "GET", path: "/studios?q=digital" },
  { label: "Search Tags", method: "GET", path: "/tags?q=glamour" },
  { label: "List Sites", method: "GET", path: "/sites" },
];

export const TpdbApiTester: React.FC<TpdbApiTesterProps> = ({
  token,
  onSaveToken,
  onToast,
}) => {
  const [method, setMethod] = useState<"GET" | "POST">("GET");
  const [endpoint, setEndpoint] = useState("/performers?q=angela+white");
  const [bodyText, setBodyText] = useState("{}");
  const [loading, setLoading] = useState(false);

  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [responseJson, setResponseJson] = useState<unknown>(null);
  const [rawResponse, setRawResponse] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const sendRequest = async (
    overrideMethod?: "GET" | "POST",
    overridePath?: string
  ) => {
    const reqMethod = overrideMethod ?? method;
    const rawPath = (overridePath ?? endpoint).trim();
    const normalizedPath = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;

    setLoading(true);
    setErrorMsg(null);
    setStatusCode(null);
    setDurationMs(null);
    const t0 = performance.now();

    try {
      const headers: Record<string, string> = {
        Accept: "application/json",
      };
      if (token.trim()) {
        headers.Authorization = `Bearer ${token.trim()}`;
      }
      const init: RequestInit = { method: reqMethod, headers };
      if (reqMethod === "POST") {
        headers["Content-Type"] = "application/json";
        init.body = bodyText;
      }

      const resp = await fetch(`/tpdb-api${normalizedPath}`, init);
      const elapsed = Math.round(performance.now() - t0);
      setStatusCode(resp.status);
      setDurationMs(elapsed);

      const text = await resp.text();
      try {
        const parsed = JSON.parse(text);
        setResponseJson(parsed);
        setRawResponse(JSON.stringify(parsed, null, 2));
      } catch {
        setResponseJson(null);
        setRawResponse(text);
      }

      if (!resp.ok) {
        setErrorMsg(`HTTP ${resp.status} ${resp.statusText}`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Request failed");
      setRawResponse("");
      setResponseJson(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendRequest();
  };

  const handleCopy = async () => {
    if (!rawResponse) return;
    await navigator.clipboard.writeText(rawResponse);
    setCopied(true);
    onToast("Copied TPDB JSON response!");
    setTimeout(() => setCopied(false), 1800);
  };

  // Extract preview items if response has data array or object
  const previewItems: Record<string, unknown>[] = (() => {
    if (!responseJson || typeof responseJson !== "object") return [];
    const d = (responseJson as { data?: unknown }).data;
    if (Array.isArray(d)) return d.slice(0, 12) as Record<string, unknown>[];
    if (d && typeof d === "object") return [d as Record<string, unknown>];
    return [];
  })();

  return (
    <div className="flex flex-col gap-5">
      {/* Request Builder */}
      <section className="rounded-xl bg-[#15171c]/90 p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="font-display text-lg font-bold text-white">
              TPDB API Tester
            </h2>
            <span className="text-[11px] text-[#9ca3af]">
              Proxied via <code>/tpdb-api</code> → <code>https://api.theporndb.net</code>
            </span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <KeyRound className="w-3.5 h-3.5 text-[#9ca3af] shrink-0" />
            <input
              type="password"
              value={token}
              onChange={(e) => onSaveToken(e.target.value)}
              placeholder="TPDB Bearer Token..."
              className="input-admin sm:w-64"
            />
          </div>
        </div>

        {/* Preset Endpoints */}
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setMethod(p.method);
                setEndpoint(p.path);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                endpoint === p.path && method === p.method
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "bg-[#0e1014] text-[#d1d5db] hover:text-white"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* URL & Send Bar */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as "GET" | "POST")}
              className="input-admin !w-24 shrink-0 font-bold"
            >
              <option value="GET">GET</option>
              <option value="POST">POST</option>
            </select>

            <input
              type="text"
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              placeholder="/performers?q=..."
              className="input-admin flex-1 min-w-0 font-mono text-xs"
            />

            <button
              type="submit"
              disabled={loading}
              className="px-5 h-10 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{loading ? "Sending..." : "Send"}</span>
            </button>
          </div>

          {method === "POST" && (
            <div>
              <label className="block text-[11px] text-[#9ca3af] mb-1">
                JSON Body
              </label>
              <textarea
                rows={3}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                className="input-admin font-mono text-xs"
              />
            </div>
          )}
        </form>
      </section>

      {/* Visual Quick Preview (if data items returned) */}
      {previewItems.length > 0 && (
        <section className="rounded-xl bg-[#15171c]/90 p-5 flex flex-col gap-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[#9ca3af]">
            Quick Result Preview ({previewItems.length})
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {previewItems.map((item, idx) => {
              const id = item.id ?? idx;
              const label = String(item.name ?? item.title ?? `#${id}`);
              const thumb = String(
                item.image ??
                  item.thumbnail ??
                  (Array.isArray(item.posters) && item.posters[0]
                    ? (item.posters[0] as { url?: string }).url ?? ""
                    : "")
              );
              return (
                <button
                  key={String(id)}
                  type="button"
                  onClick={() => {
                    const base = endpoint.includes("/scenes")
                      ? `/scenes/${id}`
                      : `/performers/${id}`;
                    setMethod("GET");
                    setEndpoint(base);
                    void sendRequest("GET", base);
                  }}
                  className="p-2 rounded-xl bg-[#0e1014] hover:bg-[#1a1d25] text-left flex flex-col gap-1.5 transition cursor-pointer"
                  title="Click to fetch full detail by ID"
                >
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={label}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-[3/4] rounded-lg object-cover object-top"
                    />
                  ) : (
                    <div className="w-full aspect-[3/4] rounded-lg bg-[#181b22] flex items-center justify-center text-[10px] text-[#6b7280]">
                      No Image
                    </div>
                  )}
                  <div className="text-xs font-bold text-white truncate">
                    {label}
                  </div>
                  <div className="text-[10px] text-[var(--accent)] font-mono truncate">
                    ID: {String(id)}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Raw JSON Response Inspector */}
      <section className="rounded-xl bg-[#15171c]/90 p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-[#9ca3af]">
              Response
            </span>
            {statusCode !== null && (
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-extrabold tabular-nums ${
                  statusCode >= 200 && statusCode < 300
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-rose-500/15 text-rose-300"
                }`}
              >
                HTTP {statusCode}
              </span>
            )}
            {durationMs !== null && (
              <span className="text-[11px] text-[#9ca3af] tabular-nums">
                {durationMs} ms
              </span>
            )}
            {errorMsg && (
              <span className="text-xs text-rose-300 font-semibold">
                {errorMsg}
              </span>
            )}
          </div>

          {rawResponse && (
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="px-3 py-1.5 rounded-lg bg-[#0e1014] hover:bg-[#1c2029] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? "Copied" : "Copy JSON"}</span>
            </button>
          )}
        </div>

        <pre className="rounded-xl bg-[#0b0c0e] p-4 text-xs font-mono text-zinc-200 overflow-auto max-h-[520px] whitespace-pre-wrap break-all">
          {rawResponse ||
            (loading
              ? "Waiting for TPDB response..."
              : "Select a preset or enter an endpoint and click Send.")}
        </pre>
      </section>
    </div>
  );
};
