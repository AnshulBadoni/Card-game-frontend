import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Database,
  ExternalLink,
  Film,
  HardDrive,
  Image as ImageIcon,
  Music,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { api } from "../../api/client";

type MediaKind = "image" | "video" | "audio" | "other";

interface B2File {
  fileId: string;
  fileName: string;
  contentType: string;
  contentLength: number;
  uploadTimestamp: number;
  mediaKind: MediaKind;
  url: string;
  inUse: boolean;
}

interface UsedAsset {
  url: string;
  source: string;
  entityName: string;
  entityId: string;
  field: string;
  mediaKind: MediaKind;
  isBackblaze: boolean;
  b2Key: string | null;
}

type ViewMode = "b2" | "used" | "unused";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 10 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

function formatDate(ts: number): string {
  if (!ts) return "—";
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return "—";
  }
}

const MediaPreview: React.FC<{ url: string; kind: MediaKind; label: string }> = ({
  url,
  kind,
  label,
}) => {
  const [imgError, setImgError] = useState(false);

  if (kind === "image" && !imgError) {
    return (
      <img
        src={url}
        alt={label}
        loading="lazy"
        onError={() => setImgError(true)}
        className="h-32 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-sunken)] object-cover"
      />
    );
  }

  if (kind === "video") {
    return (
      <video
        src={url}
        controls
        preload="metadata"
        className="h-32 w-full rounded-lg border border-[var(--border-subtle)] bg-black object-contain"
      />
    );
  }

  if (kind === "audio") {
    return (
      <div className="flex h-32 w-full flex-col items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-3">
        <Music className="h-6 w-6 text-amber-500" />
        <audio src={url} controls preload="metadata" className="w-full" />
      </div>
    );
  }

  return (
    <div className="flex h-32 w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-sunken)] text-[var(--text-muted)]">
      {kind === "image" ? <ImageIcon className="h-6 w-6" /> : <Film className="h-6 w-6" />}
      <span className="text-[11px] uppercase tracking-wider">{kind}</span>
    </div>
  );
};

export const AssetsStudio: React.FC = () => {
  const [b2Files, setB2Files] = useState<B2File[]>([]);
  const [usedAssets, setUsedAssets] = useState<UsedAsset[]>([]);
  const [b2Error, setB2Error] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>("b2");
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | MediaKind>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.admin.listAssets();
      setB2Files(data.b2Files);
      setUsedAssets(data.usedAssets);
      setB2Error(data.b2Error);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load assets");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAssets();
  }, [loadAssets]);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1500);
    } catch {
      // Clipboard may be blocked; ignore
    }
  };

  const handleDeleteB2 = async (file: B2File) => {
    const msg = file.inUse
      ? `Warning: "${file.fileName}" is still referenced in the game database. Delete it from Backblaze B2 anyway?`
      : `Delete unused Backblaze file "${file.fileName}"? This cannot be undone.`;
    if (!window.confirm(msg)) return;

    setDeletingId(file.fileId);
    try {
      await api.admin.deleteB2Asset(file.fileName, file.fileId);
      setB2Files((prev) => prev.filter((f) => f.fileId !== file.fileId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete file");
    } finally {
      setDeletingId(null);
    }
  };

  const totalB2Bytes = useMemo(
    () => b2Files.reduce((sum, f) => sum + f.contentLength, 0),
    [b2Files]
  );

  const unusedB2Files = useMemo(
    () => b2Files.filter((f) => !f.inUse),
    [b2Files]
  );

  const sources = useMemo(
    () => Array.from(new Set(usedAssets.map((a) => a.source))).sort(),
    [usedAssets]
  );

  const filteredB2 = useMemo(() => {
    const list = view === "unused" ? unusedB2Files : b2Files;
    const q = search.trim().toLowerCase();
    return list.filter((f) => {
      if (kindFilter !== "all" && f.mediaKind !== kindFilter) return false;
      if (!q) return true;
      return (
        f.fileName.toLowerCase().includes(q) ||
        f.contentType.toLowerCase().includes(q) ||
        f.url.toLowerCase().includes(q)
      );
    });
  }, [b2Files, unusedB2Files, view, search, kindFilter]);

  const filteredUsed = useMemo(() => {
    const q = search.trim().toLowerCase();
    return usedAssets.filter((a) => {
      if (kindFilter !== "all" && a.mediaKind !== kindFilter) return false;
      if (sourceFilter !== "all" && a.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        a.entityName.toLowerCase().includes(q) ||
        a.source.toLowerCase().includes(q) ||
        a.field.toLowerCase().includes(q) ||
        a.url.toLowerCase().includes(q)
      );
    });
  }, [usedAssets, search, kindFilter, sourceFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
        <div>
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            Game Assets & Backblaze B2 Media
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Inspect every Backblaze B2 upload and every media link referenced across cards, stories, bots, seasons, avatars, packs, and Gang Mode.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAssets()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <HardDrive className="h-3.5 w-3.5 text-blue-500" />
            Backblaze Uploads
          </div>
          <div className="mt-1 text-xl font-bold text-[var(--text-primary)]">
            {b2Files.length}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {formatBytes(totalB2Bytes)} total
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Database className="h-3.5 w-3.5 text-emerald-500" />
            Game Links (DB)
          </div>
          <div className="mt-1 text-xl font-bold text-[var(--text-primary)]">
            {usedAssets.length}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {usedAssets.filter((a) => a.isBackblaze).length} on Backblaze
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3">
          <div className="text-xs text-[var(--text-muted)]">Unused B2 Files</div>
          <div className="mt-1 text-xl font-bold text-amber-500">
            {unusedB2Files.length}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {formatBytes(unusedB2Files.reduce((s, f) => s + f.contentLength, 0))} reclaimable
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3">
          <div className="text-xs text-[var(--text-muted)]">External / Local Links</div>
          <div className="mt-1 text-xl font-bold text-[var(--text-primary)]">
            {usedAssets.filter((a) => !a.isBackblaze).length}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            Non-Backblaze URLs
          </div>
        </div>
      </div>

      {b2Error && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-500">
          Backblaze B2 listing unavailable: {b2Error}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-500">
          {error}
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "b2", label: `Backblaze B2 (${b2Files.length})` },
              { id: "used", label: `All Game Links (${usedAssets.length})` },
              { id: "unused", label: `Unused B2 (${unusedB2Files.length})` },
            ] as { id: ViewMode; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setView(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                view === t.id
                  ? "bg-blue-600 text-white"
                  : "bg-[var(--surface-sunken)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, source, URL..."
              className="w-56 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-sunken)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-blue-500 focus:outline-none"
            />
          </div>

          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as "all" | MediaKind)}
            aria-label="Filter by media type"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
          >
            <option value="all">All types</option>
            <option value="image">Images</option>
            <option value="video">Videos</option>
            <option value="audio">Audio</option>
            <option value="other">Other</option>
          </select>

          {view === "used" && (
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              aria-label="Filter by game source"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
            >
              <option value="all">All sources</option>
              {sources.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-8 text-center text-sm text-[var(--text-muted)]">
          Loading assets from Backblaze B2 and database...
        </div>
      ) : view === "used" ? (
        filteredUsed.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-8 text-center text-sm text-[var(--text-muted)]">
            No matching game asset links found.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredUsed.map((asset, idx) => {
              const key = `used-${asset.entityId}-${asset.field}-${idx}`;
              return (
                <div
                  key={key}
                  className="flex flex-col justify-between gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3"
                >
                  <div className="space-y-2">
                    <MediaPreview
                      url={asset.url}
                      kind={asset.mediaKind}
                      label={asset.entityName}
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-blue-500">
                        {asset.source}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          asset.isBackblaze
                            ? "bg-emerald-500/15 text-emerald-500"
                            : "bg-slate-500/15 text-[var(--text-muted)]"
                        }`}
                      >
                        {asset.isBackblaze ? "Backblaze" : "External/Local"}
                      </span>
                    </div>
                    <div>
                      <div
                        className="truncate text-sm font-semibold text-[var(--text-primary)]"
                        title={asset.entityName}
                      >
                        {asset.entityName}
                      </div>
                      <div
                        className="truncate text-[11px] text-[var(--text-muted)]"
                        title={asset.field}
                      >
                        {asset.field}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
                    <span
                      className="truncate text-[10px] text-[var(--text-muted)]"
                      title={asset.url}
                    >
                      {asset.url}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleCopy(asset.url, key)}
                        title="Copy URL"
                        className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--text-primary)]"
                      >
                        {copiedKey === key ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <a
                        href={asset.url}
                        target="_blank"
                        rel="noreferrer"
                        title="Open asset"
                        className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--text-primary)]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : filteredB2.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-8 text-center text-sm text-[var(--text-muted)]">
          No Backblaze B2 files match the current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredB2.map((file) => {
            const key = `b2-${file.fileId}`;
            const shortName = file.fileName.split("/").pop() || file.fileName;
            return (
              <div
                key={file.fileId}
                className="flex flex-col justify-between gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3"
              >
                <div className="space-y-2">
                  <MediaPreview
                    url={file.url}
                    kind={file.mediaKind}
                    label={shortName}
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        file.inUse
                          ? "bg-emerald-500/15 text-emerald-500"
                          : "bg-amber-500/15 text-amber-500"
                      }`}
                    >
                      {file.inUse ? "In Use" : "Unused"}
                    </span>
                    <span className="rounded bg-[var(--surface-sunken)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                      {formatBytes(file.contentLength)}
                    </span>
                  </div>
                  <div>
                    <div
                      className="truncate text-sm font-semibold text-[var(--text-primary)]"
                      title={file.fileName}
                    >
                      {shortName}
                    </div>
                    <div
                      className="truncate text-[11px] text-[var(--text-muted)]"
                      title={file.fileName}
                    >
                      {file.fileName}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {formatDate(file.uploadTimestamp)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
                  <span
                    className="truncate text-[10px] text-[var(--text-muted)]"
                    title={file.url}
                  >
                    {file.contentType}
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleCopy(file.url, key)}
                      title="Copy signed URL"
                      className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--text-primary)]"
                    >
                      {copiedKey === key ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <a
                      href={file.url}
                      target="_blank"
                      rel="noreferrer"
                      title="Open asset"
                      className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--text-primary)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleDeleteB2(file)}
                      disabled={deletingId === file.fileId}
                      title="Delete from Backblaze B2"
                      className="rounded p-1 text-red-500 hover:bg-red-500/10 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
