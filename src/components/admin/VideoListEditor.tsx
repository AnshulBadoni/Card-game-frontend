import React, { useRef, useState } from "react";
import { Clock, CloudUpload, Film, Loader2, Plus, Trash2 } from "lucide-react";
import { api } from "../../api/client";
import {
  encodeVideoUrlWithStart,
  parseStartTimeInput,
  parseVideoUrlAndStart,
} from "../../utils/videoTimestamp";

interface VideoListEditorProps {
  label: string;
  urls: string[];
  onChange: (nextUrls: string[]) => void;
}

export const VideoListEditor: React.FC<VideoListEditorProps> = ({
  label,
  urls,
  onChange,
}) => {
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [error, setError] = useState("");
  const rowFileRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const bulkFileRef = useRef<HTMLInputElement>(null);

  const rows = urls.length > 0 ? urls : [""];

  const updateRow = (idx: number, baseUrl: string, startSeconds: number) => {
    const next = [...rows];
    next[idx] = baseUrl.trim() ? encodeVideoUrlWithStart(baseUrl, startSeconds) : "";
    onChange(next);
  };

  const addEmptyRow = () => {
    onChange([...urls, ""]);
  };

  const removeRow = (idx: number) => {
    const next = rows.filter((_, i) => i !== idx).filter((u) => u.trim().length > 0);
    onChange(next);
  };

  const handleRowUpload = async (idx: number, files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setUploadingIndex(idx);
    setError("");
    try {
      const uploaded = await api.admin.uploadMedia(file, "video");
      const { startSeconds } = parseVideoUrlAndStart(rows[idx] ?? "");
      const next = [...rows];
      next[idx] = encodeVideoUrlWithStart(uploaded.url, startSeconds);
      onChange(next.filter((u) => u.trim().length > 0));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploadingIndex(null);
      const inputEl = rowFileRefs.current[idx];
      if (inputEl) inputEl.value = "";
    }
  };

  const handleBulkUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBulkUploading(true);
    setError("");
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const res = await api.admin.uploadMedia(file, "video");
        uploadedUrls.push(res.url);
      }
      onChange([...urls.filter((u) => u.trim().length > 0), ...uploadedUrls]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBulkUploading(false);
      if (bulkFileRef.current) bulkFileRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-300">
          <Film size={13} className="text-[var(--accent)]" />
          <span>{label} ({urls.filter((u) => u.trim()).length})</span>
        </label>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={bulkUploading}
            onClick={() => bulkFileRef.current?.click()}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-white/10 bg-white/[0.06] px-2.5 text-[10px] font-bold text-zinc-200 hover:bg-white/10 disabled:opacity-50 cursor-pointer"
          >
            {bulkUploading ? <Loader2 size={12} className="animate-spin" /> : <CloudUpload size={12} />}
            <span>Upload Files</span>
          </button>
          <input
            ref={bulkFileRef}
            type="file"
            accept=".mp4,.webm,.mov,.ogg,video/mp4,video/webm,video/quicktime,video/ogg"
            multiple
            className="hidden"
            onChange={(e) => void handleBulkUpload(e.target.files)}
          />
          <button
            type="button"
            onClick={addEmptyRow}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-2.5 text-[10px] font-black uppercase text-[var(--accent)] hover:bg-[var(--accent)]/20 cursor-pointer"
          >
            <Plus size={12} />
            <span>Add Link</span>
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {rows.map((raw, idx) => {
          const { baseUrl, startSeconds } = parseVideoUrlAndStart(raw);
          return (
            <div
              key={idx}
              className="flex flex-wrap items-center gap-2 rounded-lg border border-white/10 bg-[#101216] p-2"
            >
              <span className="w-5 text-center text-[10px] font-black text-zinc-500">
                #{idx + 1}
              </span>
              <input
                type="url"
                value={baseUrl}
                onChange={(e) => updateRow(idx, e.target.value, startSeconds)}
                placeholder="Paste video URL (MP4, WebM, YouTube)..."
                className="h-8 min-w-[180px] flex-1 rounded-md border border-white/10 bg-[#15171c] px-2.5 text-xs text-white outline-none focus:border-[var(--accent)]"
              />
              <div
                className="flex items-center gap-1 rounded-md border border-white/10 bg-[#15171c] px-2 h-8"
                title="Start timestamp in seconds (e.g. 15 or 1:30)"
              >
                <Clock size={12} className="text-zinc-400 shrink-0" />
                <input
                  type="text"
                  defaultValue={startSeconds > 0 ? String(startSeconds) : ""}
                  key={`${idx}-${startSeconds}`}
                  onBlur={(e) =>
                    updateRow(idx, baseUrl, parseStartTimeInput(e.target.value))
                  }
                  placeholder="0s"
                  className="w-14 bg-transparent text-xs text-white outline-none placeholder:text-zinc-500"
                />
              </div>
              <button
                type="button"
                disabled={uploadingIndex === idx}
                onClick={() => rowFileRefs.current[idx]?.click()}
                title="Upload video file for this slot"
                className="inline-flex h-8 items-center gap-1 rounded-md border border-white/10 bg-white/[0.05] px-2.5 text-[10px] font-bold text-zinc-300 hover:bg-white/10 cursor-pointer"
              >
                {uploadingIndex === idx ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <CloudUpload size={12} />
                )}
              </button>
              <input
                ref={(el) => {
                  rowFileRefs.current[idx] = el;
                }}
                type="file"
                accept=".mp4,.webm,.mov,.ogg,video/mp4,video/webm,video/quicktime,video/ogg"
                className="hidden"
                onChange={(e) => void handleRowUpload(idx, e.target.files)}
              />
              <button
                type="button"
                onClick={() => removeRow(idx)}
                title="Remove video"
                className="grid h-8 w-8 place-items-center rounded-md border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
              >
                <Trash2 size={12} />
              </button>
            </div>
          );
        })}
      </div>

      <p className="text-[10px] text-zinc-500">
        Set start time in seconds (e.g. <code>15</code>) or <code>MM:SS</code> (e.g. <code>1:30</code>) to skip intros.
      </p>
      {error && <p className="text-[10px] text-rose-400">{error}</p>}
    </div>
  );
};
