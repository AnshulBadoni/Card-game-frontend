import React, { useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

function toYouTubeEmbed(url: string, muted: boolean): string | null {
  try {
    const u = new URL(url);
    const muteParam = muted ? 1 : 0;
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace("/", "");
      return id
        ? `https://www.youtube.com/embed/${id}?autoplay=1&mute=${muteParam}&controls=0&disablekb=1&modestbranding=1&rel=0&loop=1&playlist=${id}`
        : null;
    }
    if (u.hostname.includes("youtube.com")) {
      const id = u.searchParams.get("v");
      return id
        ? `https://www.youtube.com/embed/${id}?autoplay=1&mute=${muteParam}&controls=0&disablekb=1&modestbranding=1&rel=0&loop=1&playlist=${id}`
        : null;
    }
  } catch {
    return null;
  }
  return null;
}

export const MediaPlayer: React.FC<{ url: string; className?: string }> = ({
  url,
  className = "w-full h-full object-cover",
}) => {
  const [muted, setMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const yt = toYouTubeEmbed(url, muted);
  const isAbsolute = className.includes("absolute");

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !muted;
    setMuted(next);
    if (videoRef.current) {
      videoRef.current.muted = next;
    }
  };

  return (
    <div
      className={
        isAbsolute
          ? "absolute inset-0 w-full h-full overflow-hidden"
          : "relative w-full h-full overflow-hidden"
      }
      onContextMenu={(e) => e.preventDefault()}
    >
      {yt ? (
        <iframe
          src={yt}
          title="Winner Video"
          allow="autoplay; encrypted-media"
          className="w-full h-full object-cover pointer-events-none"
        />
      ) : (
        <video
          ref={videoRef}
          src={url}
          autoPlay
          muted={muted}
          playsInline
          loop
          controls={false}
          disablePictureInPicture
          onContextMenu={(e) => e.preventDefault()}
          className="w-full h-full object-cover pointer-events-none"
        />
      )}

      {/* Transparent overlay blocking all native video controls & context menu */}
      <div
        className="absolute inset-0 z-10"
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Bottom-right Mute / Unmute toggle */}
      <button
        type="button"
        onClick={toggleMute}
        aria-label={muted ? "Unmute video" : "Mute video"}
        title={muted ? "Unmute" : "Mute"}
        className="absolute bottom-5 right-5 z-30 w-10 h-10 rounded-full bg-black/70 hover:bg-black/90 text-white flex items-center justify-center transition cursor-pointer"
      >
        {muted ? (
          <VolumeX className="w-5 h-5" />
        ) : (
          <Volume2 className="w-5 h-5 text-[var(--accent)]" />
        )}
      </button>
    </div>
  );
};
