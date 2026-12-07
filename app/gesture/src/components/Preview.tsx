import { openPath } from "@tauri-apps/plugin-opener";
import type { Media } from "../types/Media.type";
import { ImageThumb, AudioVideoThumb, UnknownThumb } from "./MediaThumb";

export type Badge = "selected" | "sending" | "done" | "error" | "received";

interface Props {
  media: Media | undefined;
  badge: Badge | null;
}

const BADGE_TEXT: Record<Badge, string> = {
  selected: "Selected",
  sending: "Sending…",
  done: "Sent",
  error: "Failed",
  received: "Received",
};

export function Preview({ media, badge }: Props) {
  if (!media)
    return <div className="preview empty">Open a folder to begin</div>;
  return (
    <div className="preview">
      {media.kind === "image" && (
        <ImageThumb path={media.src} alt={media.name} />
      )}
      {media.kind === "unknown" && (
        <UnknownThumb path={media.src} name={media.name} />
      )}
      {(media.kind === "audio" || media.kind == "video") && (
        <>
          <div className="thumb-backdrop">
            <AudioVideoThumb
              name={media.name}
              path={media.src}
              kind={media.kind}
            />
          </div>
          <button
            className="thumb-play"
            onClick={() => void openPath(media.src).catch(console.error)}
          >
            ▶
          </button>
        </>
      )}
      <div className="preview-name">{media.name}</div>
      {badge && <div className={`badge ${badge}`}>{BADGE_TEXT[badge]}</div>}
    </div>
  );
}
