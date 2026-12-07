import { useCallback, useState } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { readDir } from "@tauri-apps/plugin-fs";
import { ext_to_media_kind } from "../utils/media_kind";
import { Media } from "../types/Media.type";
type SharedMedia = Media & {
  system_path: string
}
export function useImageFolder() {
  const [media, setMedia] = useState<SharedMedia[]>([]);
  const [folder, setFolder] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openFolder = useCallback(async () => {
    try {
      const picked = await open({
        directory: true,
        multiple: false,
        title: "Choose an image folder",
      });
      if (typeof picked !== "string") return;
      const entries = await readDir(picked);
      const sep = picked.includes("\\") ? "\\" : "/";
      const base = picked.endsWith(sep) ? picked : picked + sep;
      const items = entries
        .filter((e) => e.isFile && ext_to_media_kind(e.name))
        .sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { numeric: true }),
        )
        .map<SharedMedia>((e) => ({
          name: e.name,
          src: convertFileSrc(base + e.name),
          kind: ext_to_media_kind(e.name)!,
          system_path: base + e.name
        } as SharedMedia));
      setMedia(items);
      setFolder(picked);
      setError(items.length ? null : "No media files found in that folder.");
    } catch (e) {
      setError(
        `Could not open folder: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }, []);

  return { media, folder, error, openFolder };
}
