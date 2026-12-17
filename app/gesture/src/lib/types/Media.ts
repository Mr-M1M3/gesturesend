export type MediaKind = "image" | "video" | "audio" | "unknown";

export type Media = {
  name: string;
  src: string;
  kind: MediaKind;
}
