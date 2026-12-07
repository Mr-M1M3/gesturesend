import {
  DiscoveredDevice,
  get_discovered_devices,
  prepare_download,
} from "../utils/localsend";
import type {
  DiscoverListener,
  IncomingListener,
  IncomingOffer,
  StatusListener,
  TransferBackend,
  TransferResult,
  TransferStatus,
} from "./transfer-backend";

import { download } from "@tauri-apps/plugin-upload";
import { downloadDir } from "@tauri-apps/api/path";
import { exists } from "@tauri-apps/plugin-fs";
import { renameFilePath } from "../utils/rename_duplicate";
interface MockOptions {
  durationMs: number;
  steps: number;
  failureRate: number; // 0..1
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
// temporary image
export const svgUrl = (label: string) =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300'><rect width='100%' height='100%' fill='hsl(${Math.floor(Math.random() * 360)},60%,40%)'/><text x='50%' y='50%' fill='white' font-size='24' text-anchor='middle'>${label}</text></svg>`,
  );
export class MockBackend implements TransferBackend {
  private listeners = new Set<StatusListener>();
  private incomingListeners = new Set<IncomingListener>();

  private discoverListener = new Set<DiscoverListener>();
  private offers = new Map<string, IncomingOffer>();
  private discovered_devices = new Map<string, DiscoveredDevice>();
  private seq = 0;

  constructor(
    private readonly opts: MockOptions = {
      durationMs: 300,
      steps: 1,
      failureRate: 0.01,
    },
  ) {}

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
    const failAt =
      Math.random() < failureRate
        ? Math.ceil(steps * (0.3 + Math.random() * 0.5))
        : -1;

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

  public onDiscover(cb: DiscoverListener) {
    this.discoverListener.add(cb);
    return () => {
      this.discoverListener.delete(cb);
    };
  }
  sanitizeFileName(name: string) {
    const cleaned = name
      // Replace control characters and OS-forbidden characters with underscore
      .replace(/[\x00-\x1F\x7F<>:"/\\|?*]/g, "_")
      // Replace spaces and other unusual filename characters with underscore
      // Keep letters, numbers, underscore, hyphen, and dot
      .replace(/[^\w.\- ]/g, "_")
      .replace(/[ ]+/g, "_")
      // Avoid Windows reserved names
      .replace(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i, "_$1$2");

    return cleaned || "file";
  }
  async discover() {
    let available_devices = await get_discovered_devices();
    console.dir(available_devices);
    // if (available_devices.length > 0) {
    for (let device of available_devices) {
      this.seq += 1;
      this.discovered_devices.set(device.fingerprint, device);
      for (let cb of this.discoverListener) {
        cb(device);
      }
    }
    // }
  }

  async get_session(origin: string) {
    let origin_without_trailing_slash =
      origin.charAt(origin.length - 1) === "/"
        ? origin.substring(0, origin.length - 1)
        : origin;
    return await prepare_download(origin_without_trailing_slash);
  }
  async download(url: string, save_as: string, on_progress?: ((size: number, downloaded: number) => void)) {
    let saved_at = `${await downloadDir()}/GestureSend/${this.sanitizeFileName(save_as)}`;
    if (await exists(saved_at)) {
      saved_at = await renameFilePath(saved_at, exists);
    }
    await download(
      url,
      saved_at,
      ({ progressTotal, total }) => on_progress &&
        on_progress(total, progressTotal)
    );
    return saved_at;
  }


  // async acceptFile(offerId: string): Promise<ReceiveResult> {
  //   const offer = this.offers.get(offerId);
  //   if (!offer) return { ok: false, error: "Mock: unknown or expired offer" };

  //   const { durationMs, steps, failureRate } = this.opts;
  //   const failAt =
  //     Math.random() < failureRate
  //       ? Math.ceil(steps * (0.3 + Math.random() * 0.5))
  //       : -1;

  //   for (let i = 1; i <= steps; i++) {
  //     await sleep(durationMs / steps);
  //     if (i === failAt) {
  //       this.offers.delete(offerId);
  //       this.emitReceive({
  //         offerId,
  //         phase: "error",
  //         progress: (i - 1) / steps,
  //       });
  //       return { ok: false, error: "Mock: simulated connection failure" };
  //     }
  //     this.emitReceive({ offerId, phase: "receiving", progress: i / steps });
  //   }
  //   this.offers.delete(offerId);
  //   this.emitReceive({ offerId, phase: "done", progress: 1 });
  //   return {
  //     ok: true,
  //     previewUrl: svgUrl(offer.name),
  //     message: `Mock: received ${offer.name}`,
  //   };
  // }

  async rejectFile(offerId: string): Promise<void> {
    this.offers.delete(offerId);
  }
}
