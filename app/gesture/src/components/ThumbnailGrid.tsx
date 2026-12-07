import { useEffect, useRef } from "react";
import type { Media } from "../types/Media.type";
import { AudioVideoThumb, ImageThumb, UnknownThumb } from "./MediaThumb";

interface Props {
  media: Media[];
  index: number;
  markedPaths: ReadonlySet<string>;
  disabled: boolean;
  onPick: (i: number) => void;
}

export function ThumbnailGrid({
  media,
  index,
  markedPaths,
  disabled,
  onPick,
}: Props) {
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [index]);

  return (
    <div className="grid">
      {media.map((media_file, i) => (
        <button
          key={media_file.src}
          ref={i === index ? activeRef : undefined}
          className={`thumb${i === index ? " active" : ""}${markedPaths.has(media_file.src) ? " marked" : ""}`}
          disabled={disabled}
          onClick={() => onPick(i)}
          title={media_file.name}
        >
          {media_file.kind === "image" && (
            <ImageThumb path={media_file.src} alt={media_file.name} />
          )}
          {media_file.kind === "unknown" && (
            <UnknownThumb path={media_file.src} name={media_file.name} />
          )}
          {(media_file.kind === "audio" || media_file.kind == "video") && (
            <AudioVideoThumb
              path={media_file.src}
              name={media_file.name}
              kind={media_file.kind}
            />
          )}
        </button>
      ))}
    </div>
  );
}
