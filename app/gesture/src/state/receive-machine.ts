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
  | { type: "discovered"; from: DiscoveredDevice }
  | { type: "accept" }
  | { type: "decline" }
  | { type: "dismiss" }
  | { type: "progress"; progress: number }
  | { type: "succeeded"; savedPath: string }
  | { type: "failed"; reason: ReceiveError };
export type RecvEvnt =
  | { type: "discovered"; device: DiscoveredDevice }
  | {
      type: "progress";
      progress: number;
    }
  | { type: "failed"; reason: ReceiveError };

export type RecvState =
  | { status: "idle" }
  | { status: "receiving"; from: DiscoveredDevice; progress: number }
  | { status: "failed"; from: DiscoveredDevice; error: ReceiveError };
export const initial_recv_state: RecvState = { status: "idle" };
export function recvReducer(
  current_state: RecvState,
  event: RecvEvnt,
): RecvState {
  switch (event.type) {
    case "discovered":
      if (current_state.status === "receiving") {
        throw new Error(
          "cannot receive from another device while receiving from another device",
        );
      }
      return { status: "receiving", from: event.device, progress: 0 };

    case "progress":
      if (!(current_state.status === "receiving")) {
        throw new Error(
          `progress event fired before getting to receiving state. current receive state is ${current_state.status}.`,
        );
      }
      return { ...current_state, progress: event.progress };

    case "failed":
      if (!(current_state.status === "receiving")) {
        throw new Error("failed event fired while no receive is ongoing.");
      }
      return {
        status: "failed",
        from: current_state.from,
        error: event.reason,
      };
  }
}
export type ReceiveUiAction = "accept" | "decline" | "dismiss";

export const initialReceiveState: ReceiveState = { status: "idle" };

export function receiveReducer(s: ReceiveState, e: ReceiveEvent): ReceiveState {
  switch (e.type) {
    case "discovered":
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
