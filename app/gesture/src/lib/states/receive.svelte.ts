import { type ReceivedFile, type SavedFile } from "@/types/ReceivedFile";
import type { DiscoveredDevice } from "@/binding";
import { writable, type Writable } from "svelte/store";
import type { Receipt } from "@/components/pages/receive/received";

export type ReceiveError =
  | {
      kind: "session_miss";
      message: string;
    }
  | {
      kind: "file_download";
      files: Map<
        ReceivedFile,
        { message: string; random_id_to_use_as_render_key: string }
      >;
    };
export type RecvEvnt =
  | { type: "discovered"; device: DiscoveredDevice }
  | {
      type: "progress";
      progress: number;
    }
  | { type: "cancel"; from: DiscoveredDevice; progress: number }
  | { type: "succeeded" }
  | { type: "failed"; reason: ReceiveError };

export type RecvState =
  | { status: "idle" }
  | { status: "receiving"; from: DiscoveredDevice; progress: number }
  | {
      status: "failed";
      from: DiscoveredDevice;
      error: ReceiveError;
      progress: number;
    };
export const initial_recv_state: RecvState = { status: "idle" };
let succeed_count = 0;

export class ReceiveStatus {
  public stage = $state<RecvState>({ status: "idle" });
  constructor() {}
  public dispatch(event: RecvEvnt) {
    switch (event.type) {
      case "discovered":
        if (this.stage.status === "receiving") {
          // "cannot receive from another device while receiving from another device"
          this.stage = this.stage;
        }
        this.stage = { status: "receiving", from: event.device, progress: 0 };
        break;

      case "progress":
        if (!(this.stage.status === "receiving")) {
          throw new Error(
            `progress event fired before getting to receiving state. current receive state is ${this.stage.status}.`,
          );
        }
        this.stage = { ...this.stage, progress: event.progress };
        break;
      case "succeeded":
        console.log(
          `fired succeed, fired before ${succeed_count}, current stet: `,
        );
        console.dir(this.stage);
        if (this.stage.status !== "receiving") {
          throw new Error("succeeded event fired before receiving files.");
        }
        succeed_count++;
        console.log("this.stage =ing state: idle");
        this.stage = { status: "idle" };
        break;
      case "failed":
        if (!(this.stage.status === "receiving")) {
          throw new Error("failed event fired while no receive is ongoing.");
        }
        this.stage = {
          status: "failed",
          from: this.stage.from,
          error: event.reason,
          progress: this.stage.progress,
        };
        break;
    }
  }
}
export let receiveState = new ReceiveStatus();

export let savedFiles = $state<SavedFile[]>([]);
export let receipts = $state<Receipt[]>([]);
export let deviceHistory = $state<DiscoveredDevice[]>([]);
