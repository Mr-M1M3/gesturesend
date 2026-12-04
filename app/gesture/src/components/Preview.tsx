import type { ImageItem } from "../hooks/useImageFolder";

export type Badge = "selected" | "sending" | "done" | "error";

interface Props {
  image: ImageItem | undefined;
  badge: Badge | null;
}

const BADGE_TEXT: Record<Badge, string> = {
  selected: "Selected",
  sending: "Sending…",
  done: "Sent",
  error: "Failed",
};

export function Preview({ image, badge }: Props) {
  if (!image) return <div className="preview empty">Open a folder to begin</div>;
  return (
    <div className="preview">
      <img src={image.src} alt={image.name} />
      <div className="preview-name">{image.name}</div>
      {badge && <div className={`badge ${badge}`}>{BADGE_TEXT[badge]}</div>}
    </div>
  );
}
