import type { IncomingOffer } from "../backend/transfer-backend";

export type ReceiveState =
  | { status: "idle" }
  | { status: "offered"; offer: IncomingOffer }
  | { status: "receiving"; offer: IncomingOffer; progress: number }
  | { status: "received"; offer: IncomingOffer; savedPath?: string; message?: string }
  | { status: "error"; offer: IncomingOffer; message: string };

export type ReceiveEvent =
  | { type: "offer"; offer: IncomingOffer }
  | { type: "accept" }
  | { type: "decline" }
  | { type: "dismiss" }
  | { type: "progress"; progress: number }
  | { type: "succeeded"; savedPath?: string; message?: string }
  | { type: "failed"; message: string };

export type ReceiveUiAction = "accept" | "decline" | "dismiss";

export const initialReceiveState: ReceiveState = { status: "idle" };

export function receiveReducer(s: ReceiveState, e: ReceiveEvent): ReceiveState {
  switch (e.type) {
    case "offer":
      return s.status === "offered" || s.status === "receiving" ? s : { status: "offered", offer: e.offer };
    case "accept":
      return s.status === "offered" ? { status: "receiving", offer: s.offer, progress: 0 } : s;
    case "decline":
      return s.status === "offered" ? { status: "idle" } : s;
    case "dismiss":
      return s.status === "received" || s.status === "error" ? { status: "idle" } : s;
    case "progress":
      return s.status === "receiving" ? { ...s, progress: e.progress } : s;
    case "succeeded":
      return s.status === "receiving"
        ? { status: "received", offer: s.offer, savedPath: e.savedPath, message: e.message }
        : s;
    case "failed":
      return s.status === "receiving" ? { status: "error", offer: s.offer, message: e.message } : s;
  }
}

export function canPerformReceive(action: ReceiveUiAction, s: ReceiveState): boolean {
  switch (action) {
    case "accept":
    case "decline":
      return s.status === "offered";
    case "dismiss":
      return s.status === "received" || s.status === "error";
  }
}
