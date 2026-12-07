import { MediaKind } from "../types/Media.type";

export const EXT: Record<Exclude<MediaKind, "unknown">, RegExp> = {
  image: /\.(png|jpe?g|gif|webp|bmp|avif|svg)$/i,
  video: /\.(mp4|webm|mov|m4v|mkv|ogv)$/i,
  audio: /\.(mp3|wav|ogg|oga|flac|m4a|aac|opus)$/i,
};

export function ext_to_media_kind(name: string): MediaKind {
  return (
    (Object.keys(EXT) as (keyof typeof EXT)[]).find((k) => EXT[k].test(name)) ??
    "unknown"
  );
}

export function filetype_to_media_kind(
  contentType: string | null | undefined,
): MediaKind {
  if (!contentType) return "unknown";

  // Strip parameters like "; charset=utf-8" and normalize.
  const mime = contentType.split(";")[0].trim().toLowerCase();
  if (!mime) return "unknown";

  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("image/")) return "image";

  return "unknown";
}
