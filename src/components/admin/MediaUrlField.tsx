import React, { useRef, useState } from "react";
import { CloudUpload, Link2, Loader2 } from "lucide-react";
import { api } from "../../api/client";
import { resolveMediaUrl } from "../../utils/mediaUrl";

type MediaKind = "image" | "audio" | "video";
interface Props {
  label: string;
  kind: MediaKind;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  multiple?: boolean;
  required?: boolean;
}
const accept: Record<MediaKind, string> = {
  image: ".jpg,.jpeg,.png,.webp,.gif,.avif,image/jpeg,image/png,image/webp,image/gif,image/avif",
  audio: ".mp3,.m4a,.wav,.ogg,.webm,.aac,audio/mpeg,audio/mp4,audio/wav,audio/ogg,audio/webm,audio/aac",
  video: ".mp4,.webm,.mov,.ogg,video/mp4,video/webm,video/quicktime,video/ogg",
};
const input = "h-9 w-full min-w-0 rounded-lg border border-white/10 bg-[#101216] px-3 text-xs text-white outline-none focus:border-[var(--accent)]";

export const MediaUrlField: React.FC<Props> = ({ label, kind, value, onChange, placeholder, className = "", multiple = false, required = false }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true); setError("");
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) uploaded.push((await api.admin.uploadMedia(file, kind)).url);
      const next = multiple ? [value.trim(), ...uploaded].filter(Boolean).join("\n") : uploaded[0];
      onChange(next);
    } catch (e) { setError(e instanceof Error ? e.message : "Upload failed"); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  return <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
    <label className="text-[10px] font-medium text-zinc-400">{label}</label>
    <div className="flex min-w-0 items-start gap-2">
      {multiple ? <textarea className={`${input} h-auto min-h-16 resize-y py-2`} value={value} required={required && !value.trim()} onChange={e => onChange(e.target.value)} placeholder={placeholder ?? `Paste an accessible ${kind} URL, one per line`}/> : <input className={input} type="url" value={value} required={required && !value.trim()} onChange={e => onChange(e.target.value)} placeholder={placeholder ?? `Paste an accessible ${kind} URL`}/>}
      <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.06] px-3 text-[10px] font-bold text-zinc-200 hover:bg-white/10 disabled:opacity-50" title={`Upload ${kind} to Backblaze B2`}>
        {uploading ? <Loader2 size={13} className="animate-spin"/> : <CloudUpload size={13}/>} {uploading ? "Uploading" : "Upload"}
      </button>
      <input ref={fileRef} type="file" accept={accept[kind]} multiple={multiple} className="hidden" onChange={e => void upload(e.target.files)}/>
    </div>
    {multiple && <p className="text-[9px] text-zinc-600">For multiple uploads, URLs are added one per line.</p>}
    <p className="text-[9px] text-zinc-600">Uploaded files stay in your private Backblaze bucket and are delivered via the Cloudflare Worker CDN.</p>
    {error && <p className="text-[10px] text-red-300">{error}</p>}
    {value && kind === "image" && <img src={resolveMediaUrl(value.split(/\r?\n/)[0])} alt="Media preview" className="mt-1 max-h-24 max-w-32 rounded-md border border-white/10 object-contain"/>}
    {value && kind !== "image" && <div className="flex items-center gap-1 text-[9px] text-zinc-600"><Link2 size={10}/> URL saved to the media field</div>}
  </div>;
};
