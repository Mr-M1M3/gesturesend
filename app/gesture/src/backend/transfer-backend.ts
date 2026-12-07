import { DiscoveredDevice } from "../utils/localsend";

export type TransferResult =
  { ok: true; message?: string } | { ok: false; error: string };

export interface TransferStatus {
  path: string;
  phase: "sending" | "done" | "error";
  progress: number; // 0..1
}

export type StatusListener = (status: TransferStatus) => void;

export interface IncomingOffer {
  id: string;
  name: string;
  sizeBytes: number;
  from: string;
}


export type ReceiveResult =
  | { ok: true; savedPath?: string; previewUrl?: string; message?: string }
  | { ok: false; error: string };

export interface ReceivingStatus {
  from: DiscoveredDevice,
  phase: "receiving" | "done" | "error";
  progress: number; // 0..1
}

export type IncomingListener = (offer: IncomingOffer) => void;
export type DiscoverListener = (device: DiscoveredDevice) => void;
export type ReceivingStatusListener = (status: ReceivingStatus) => void;

export interface TransferBackend {
  sendFile(path: string): Promise<TransferResult>;
  /** Subscribe to send progress updates. Returns an unsubscribe function. */
  onStatus(cb: StatusListener): () => void;

  /** Peer wants to send us a file. Returns an unsubscribe function. */
  onIncoming(cb: IncomingListener): () => void;
  /** User accepted. Backend downloads/saves the file and decides where. */
  // acceptFile(offerId: string): Promise<ReceiveResult>;
  /** User declined (or UI was busy). */
  rejectFile(offerId: string): Promise<void>;
}
