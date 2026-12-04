import { useCallback, useState } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { readDir } from "@tauri-apps/plugin-fs";

export interface ImageItem {
  name: string;
  path: string;
  src: string;
}

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp|avif)$/i;

export function useImageFolder() {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [folder, setFolder] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openFolder = useCallback(async () => {
    try {
      const picked = await open({ directory: true, multiple: false, title: "Choose an image folder" });
      if (typeof picked !== "string") return;
      const entries = await readDir(picked);
      const sep = picked.includes("\\") ? "\\" : "/";
      const base = picked.endsWith(sep) ? picked : picked + sep;
      const items = entries
        .filter((e) => e.isFile && IMAGE_EXT.test(e.name))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
        .map((e) => ({ name: e.name, path: base + e.name, src: convertFileSrc(base + e.name) }));
      setImages(items);
      setFolder(picked);
      setError(items.length ? null : "No images found in that folder.");
    } catch (e) {
      setError(`Could not open folder: ${e instanceof Error ? e.message : String(e)}`);
    }
  }, []);

  return { images, folder, error, openFolder };
}
