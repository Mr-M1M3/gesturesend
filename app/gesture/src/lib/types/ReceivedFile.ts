import type { ReceivedFile } from "@/binding";

export type { ReceivedFile } from "@/binding";

export type SavedFile = ReceivedFile & {
  saved_at: string;
};
