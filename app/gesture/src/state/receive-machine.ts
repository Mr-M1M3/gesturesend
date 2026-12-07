import type { IncomingOffer } from "../backend/transfer-backend";
import { DiscoveredDevice, ReceivedFile } from "../utils/localsend";

export type ReceiveError =
  | {
      kind: "session_miss";
      message: string;
    }
  | {
      kind: "file_download";
      file: Map<ReceivedFile, string>;
    };
export type ReceiveState =
  | { status: "idle" }
  | { status: "awaiting_approval"; from: DiscoveredDevice }
  | { status: "receiving"; from: DiscoveredDevice; progress: number }
  | {
      status: "received";
      from: DiscoveredDevice;
      savedPath?: string;
      message?: string;
    }
  | { status: "error"; from: DiscoveredDevice; error: ReceiveError };
export type ReceiveEvent =
  | { type: "discover"; from: DiscoveredDevice }
  | { type: "accept" }
  | { type: "decline" }
  | { type: "dismiss" }
  | { type: "progress"; progress: number }
  | { type: "succeeded"; savedPath: string }
  | { type: "failed"; reason: ReceiveError };

export type ReceiveUiAction = "accept" | "decline" | "dismiss";

export const initialReceiveState: ReceiveState = { status: "idle" };

export function receiveReducer(s: ReceiveState, e: ReceiveEvent): ReceiveState {
  switch (e.type) {
    case "discover":
      return s.status === "awaiting_approval" || s.status === "receiving"
        ? s
        : { status: "awaiting_approval", from: e.from };
    case "accept":
      return s.status === "awaiting_approval"
        ? { status: "receiving", from: s.from, progress: 0 }
        : s;
    case "decline":
      return s.status === "awaiting_approval" ? { status: "idle" } : s;
    case "dismiss":
      return s.status === "received" || s.status === "error"
        ? { status: "idle" }
        : s;
    case "progress":
      return s.status === "receiving" ? { ...s, progress: e.progress } : s;
    case "succeeded":
      return s.status === "receiving"
        ? {
            status: "received",
            from: s.from,
            savedPath: e.savedPath,
          }
        : s;
    case "failed":
      return s.status === "receiving"
        ? { status: "error", from: s.from, error: e.reason }
        : s;
  }
}

export function canPerformReceive(
  action: ReceiveUiAction,
  s: ReceiveState,
): boolean {
  switch (action) {
    case "accept":
    case "decline":
      return s.status === "awaiting_approval";
    case "dismiss":
      return s.status === "received" || s.status === "error";
  }
}
