import type {
  IncomingListener,
  IncomingOffer,
  ReceiveResult,
  ReceiveStatus,
  ReceiveStatusListener,
  StatusListener,
  TransferBackend,
  TransferResult,
  TransferStatus,
} from "./transfer-backend";

interface MockOptions {
  durationMs: number;
  steps: number;
  failureRate: number; // 0..1
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const SAMPLE_NAMES = ["holiday.jpg", "diagram.png", "scan-0042.webp", "cat.gif"];

export class MockBackend implements TransferBackend {
  private listeners = new Set<StatusListener>();
  private incomingListeners = new Set<IncomingListener>();
  private receiveListeners = new Set<ReceiveStatusListener>();
  private offers = new Map<string, IncomingOffer>();
  private seq = 0;

  constructor(private readonly opts: MockOptions = { durationMs: 1800, steps: 12, failureRate: 0.2 }) {}

  // ---- Sending ----

  onStatus(cb: StatusListener): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private emit(status: TransferStatus) {
    this.listeners.forEach((l) => l(status));
  }

  async sendFile(path: string): Promise<TransferResult> {
    const { durationMs, steps, failureRate } = this.opts;
    const failAt = Math.random() < failureRate ? Math.ceil(steps * (0.3 + Math.random() * 0.5)) : -1;

    for (let i = 1; i <= steps; i++) {
      await sleep(durationMs / steps);
      if (i === failAt) {
        this.emit({ path, phase: "error", progress: (i - 1) / steps });
        return { ok: false, error: "Mock: simulated connection failure" };
      }
      this.emit({ path, phase: "sending", progress: i / steps });
    }
    this.emit({ path, phase: "done", progress: 1 });
    return { ok: true, message: `Mock: sent ${path}` };
  }

  // ---- Receiving ----

  onIncoming(cb: IncomingListener): () => void {
    this.incomingListeners.add(cb);
    return () => {
      this.incomingListeners.delete(cb);
    };
  }

  onReceiveStatus(cb: ReceiveStatusListener): () => void {
    this.receiveListeners.add(cb);
    return () => {
      this.receiveListeners.delete(cb);
    };
  }

  private emitReceive(status: ReceiveStatus) {
    this.receiveListeners.forEach((l) => l(status));
  }

  devSimulateIncoming(): void {
    this.seq += 1;
    const offer: IncomingOffer = {
      id: `mock-offer-${this.seq}`,
      name: SAMPLE_NAMES[this.seq % SAMPLE_NAMES.length],
      sizeBytes: 200_000 + Math.floor(Math.random() * 4_000_000),
      from: "Mock peer",
    };
    this.offers.set(offer.id, offer);
    this.incomingListeners.forEach((l) => l(offer));
  }

  async acceptFile(offerId: string): Promise<ReceiveResult> {
    const offer = this.offers.get(offerId);
    if (!offer) return { ok: false, error: "Mock: unknown or expired offer" };

    const { durationMs, steps, failureRate } = this.opts;
    const failAt = Math.random() < failureRate ? Math.ceil(steps * (0.3 + Math.random() * 0.5)) : -1;

    for (let i = 1; i <= steps; i++) {
      await sleep(durationMs / steps);
      if (i === failAt) {
        this.offers.delete(offerId);
        this.emitReceive({ offerId, phase: "error", progress: (i - 1) / steps });
        return { ok: false, error: "Mock: simulated connection failure" };
      }
      this.emitReceive({ offerId, phase: "receiving", progress: i / steps });
    }
    this.offers.delete(offerId);
    this.emitReceive({ offerId, phase: "done", progress: 1 });
    return { ok: true, message: `Mock: received ${offer.name}` };
  }

  async rejectFile(offerId: string): Promise<void> {
    this.offers.delete(offerId);
  }
}
