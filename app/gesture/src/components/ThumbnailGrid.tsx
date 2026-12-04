import { useEffect, useRef } from "react";
import type { ImageItem } from "../hooks/useImageFolder";

interface Props {
  images: ImageItem[];
  index: number;
  markedPaths: ReadonlySet<string>;
  disabled: boolean;
  onPick: (i: number) => void;
}

export function ThumbnailGrid({ images, index, markedPaths, disabled, onPick }: Props) {
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [index]);

  return (
    <div className="grid">
      {images.map((img, i) => (
        <button
          key={img.path}
          ref={i === index ? activeRef : undefined}
          className={`thumb${i === index ? " active" : ""}${markedPaths.has(img.path) ? " marked" : ""}`}
          disabled={disabled}
          onClick={() => onPick(i)}
          title={img.name}
        >
          <img src={img.src} alt={img.name} loading="lazy" decoding="async" />
        </button>
      ))}
    </div>
  );
}
