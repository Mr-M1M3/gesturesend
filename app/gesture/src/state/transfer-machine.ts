import type { ViewerAction } from "../config/gesture-config";

export interface FileFailure {
  path: string;
  error: string;
}

export type TransferState =
  | { status: "idle" }
  | { status: "selected"; paths: string[] }
  | {
      status: "sending";
      paths: string[];
      current: number; // index of file being sent
      progress: number; // 0..1 of the current file
      sent: number;
      failed: FileFailure[];
    }
  | { status: "done"; paths: string[]; sent: number }
  | { status: "error"; paths: string[]; sent: number; failed: FileFailure[] };

type SendingState = Extract<TransferState, { status: "sending" }>;

export type TransferAction =
  | { type: "select"; path: string }
  | { type: "unselect"; path: string }
  | { type: "clear" }
  | { type: "start" }
  | { type: "progress"; progress: number }
  | { type: "file-ok" }
  | { type: "file-failed"; error: string };

export const initialTransferState: TransferState = { status: "idle" };

function advance(s: SendingState, failure: FileFailure | null): TransferState {
  const sent = failure ? s.sent : s.sent + 1;
  const failed = failure ? [...s.failed, failure] : s.failed;
  const next = s.current + 1;
  if (next < s.paths.length) return { ...s, current: next, progress: 0, sent, failed };
  return failed.length === 0
    ? { status: "done", paths: s.paths, sent }
    : { status: "error", paths: s.paths, sent, failed };
}

export function transferReducer(s: TransferState, a: TransferAction): TransferState {
  switch (a.type) {
    case "select":
      if (s.status === "sending") return s;
      if (s.status === "selected") {
        return s.paths.includes(a.path) ? s : { status: "selected", paths: [...s.paths, a.path] };
      }
      return { status: "selected", paths: [a.path] }; // idle / done / error: fresh selection
    case "unselect": {
      if (s.status !== "selected" || !s.paths.includes(a.path)) return s;
      const paths = s.paths.filter((p) => p !== a.path);
      return paths.length ? { status: "selected", paths } : { status: "idle" };
    }
    case "clear":
      return s.status === "selected" || s.status === "done" || s.status === "error" ? { status: "idle" } : s;
    case "start":
      return s.status === "selected"
        ? { status: "sending", paths: s.paths, current: 0, progress: 0, sent: 0, failed: [] }
        : s;
    case "progress":
      return s.status === "sending" ? { ...s, progress: a.progress } : s;
    case "file-ok":
      return s.status === "sending" ? advance(s, null) : s;
    case "file-failed":
      return s.status === "sending" ? advance(s, { path: s.paths[s.current], error: a.error }) : s;
  }
}

export interface PerformContext {
  hasImages: boolean;
  currentPath: string | undefined;
}

/** Single source of truth for "is this action valid right now?" (keyboard, mouse, gestures). */
export function canPerform(action: ViewerAction, s: TransferState, ctx: PerformContext): boolean {
  if (!ctx.hasImages) return false;
  const busy = s.status === "sending";
  const selected = s.status === "selected" ? s.paths : [];
  const cur = ctx.currentPath;
  switch (action) {
    case "next":
    case "previous":
      return !busy;
    case "select":
      return !busy && cur !== undefined && !selected.includes(cur);
    case "unselect":
      return cur !== undefined && selected.includes(cur);
    case "send":
      return s.status === "selected";
    case "clear":
      return s.status === "selected" || s.status === "done" || s.status === "error";
  }
}
