import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { generateAbstractSVG } from "../utils/generate_svg";

const cache = new Map<string, string | null>(); // path -> blob URL (null = failed)
const LIMIT = 2; // max parallel ffmpeg runs
let active = 0;
const waiting: (() => void)[] = [];

async function limited<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= LIMIT) await new Promise<void>((r) => waiting.push(r));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    waiting.shift()?.();
  }
}

interface AudioVideo {
  path: string;
  name: string;
  kind: "video" | "audio";
}

export function AudioVideoThumb({ path, name, kind }: AudioVideo) {
  const ref = useRef<HTMLSpanElement>(null);
  const [src, setSrc] = useState<string | null>(cache.get(path) ?? null);
  const icon = kind === "video" ? "▶" : "♪";

  useEffect(() => {
    if (cache.has(path)) {
      setSrc(cache.get(path) ?? null);
      return;
    }
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; // only generate for visible tiles
      io.disconnect();
      limited(() => invoke<ArrayBuffer>("media_thumbnail", { path }))
        .then((buf) => {
          const url = URL.createObjectURL(
            new Blob([buf], { type: "image/jpeg" }),
          );
          cache.set(path, url);
          if (!cancelled) setSrc(url);
        })
        .catch(() => cache.set(path, null));
    });
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, [path]);

  return (
    <span ref={ref} className="media-thumb">
      {src ? (
        <>
          <img src={src} alt={name} />
          <i className="kind">{icon}</i>
        </>
      ) : (
        <>
          <img
            src={generateAbstractSVG(
              `${icon} ${name}`,
              `Couldn't load thumbnail.`,
            )}
            alt="generated thumbnail"
          />

          <i className="kind">{icon}</i>
        </>
      )}
    </span>
  );
}

export function ImageThumb({ path, alt }: { path: string; alt: string }) {
  return (
    <>
      <img src={path} alt={alt} loading="lazy" decoding="async" />
    </>
  );
}

export function UnknownThumb({ name }: { path: string; name: string }) {
  return (
    <>
      <img
        src={generateAbstractSVG(
          `unknown filetype: ${name}`,
          `Couldn't load thumbnail.`,
        )}
        alt="generated thumbnail"
      />
    </>
  );
}
