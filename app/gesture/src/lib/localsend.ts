import {
  get_discovered_devices,
  prepare_download,
  start_sharing,
  shutdown,
  stop_sharing,
} from "@/binding";
import type { DiscoveredDevice, ReceivedFile } from "@/binding";

import { download } from "@tauri-apps/plugin-upload";
import { downloadDir } from "@tauri-apps/api/path";
import { exists } from "@tauri-apps/plugin-fs";
import { renameFilePath } from "@/renameDuplicate";
import { debounce_async } from "@/debounce";
import { type ServerInfo } from "@/types/ServerState";
import { sanitizeFileName } from "./sanitize";
import { discoveredDevices } from "./states/discovery.svelte";
import {
  deviceHistory,
  receipts,
  receiveState,
  savedFiles,
} from "./states/receive.svelte";
type DiscoveryListener = (device: DiscoveredDevice) => void;
export class LocalSend {
  private discoverListener = new Set<DiscoveryListener>();

  public onDiscover(cb: DiscoveryListener) {
    this.discoverListener.add(cb);
    return () => {
      this.discoverListener.delete(cb);
    };
  }

  async share(paths: string[]): Promise<ServerInfo> {
    return await start_sharing(paths);
  }

  discover = debounce_async(this.discover_internal, this, 300);

  async discover_internal() {
    console.log("discovering");
    let available_devices = await get_discovered_devices();
    console.dir(available_devices);
    for (let device of available_devices) {
      for (let cb of this.discoverListener) {
        cb(device);
      }
    }
  }

  async get_session(origin: string) {
    let origin_without_trailing_slash =
      origin.charAt(origin.length - 1) === "/"
        ? origin.substring(0, origin.length - 1)
        : origin;
    return await prepare_download(origin_without_trailing_slash);
  }

  async download(
    url: string,
    save_as: string,
    on_progress?: (size: number, downloaded: number) => void,
  ) {
    let saved_at = `${await downloadDir()}/GestureSend/${sanitizeFileName(save_as)}`;
    if (await exists(saved_at)) {
      saved_at = await renameFilePath(saved_at, exists);
    }
    await download(
      url,
      saved_at,
      ({ progressTotal, total }) =>
        on_progress && on_progress(total, progressTotal),
    );
    return saved_at;
  }
  async receive() {
    if (receiveState.stage.status === "receiving") {
      return;
    }

    let device = discoveredDevices.values().next().value;

    if (!device) return;

    // discovered event fired, and receive state is now receiving
    receiveState.dispatch({ type: "discovered", device });

    let session = await this.get_session(device.url)
      .then(async (session) => {
        let failed = new Map<
          ReceivedFile,
          { message: string; random_id_to_use_as_render_key: string }
        >();
        let progress = 0;
        let total_download_size = 0;
        for (let file of Object.values(session.files || {})) {
          total_download_size += file.size;
        }
        let file_count = 0;
        for (let file of Object.values(session.files || {})) {
          file_count++;
          console.log(`${file_count} downloading: `);
          console.dir(file);
          try {
            let download_server_origin =
              device.url.charAt(device.url.length - 1) === "/"
                ? device.url.substring(0, device.url.length - 1)
                : device.url;

            let saved_at = await this.download(
              `${download_server_origin}/api/localsend/v2/download?sessionId=${session.sessionId}&fileId=${file.id}`,
              file.fileName,
              (_, downloaded) => {
                progress += downloaded / total_download_size;

                receiveState.dispatch({ type: "progress", progress });
              },
            );
            savedFiles.push({
              ...file,
              saved_at,
            });
            receipts.push({
              device,
              file: { ...file, saved_at },
              receivedAt: Date.now(),
            });
          } catch (err) {
            failed.set(file, {
              random_id_to_use_as_render_key: crypto.randomUUID(),
              message: JSON.stringify(structuredClone(err)),
            });
          }
        }
        if (failed.size > 0) {
          receiveState.dispatch({
            type: "failed",
            reason: {
              kind: "file_download",
              files: failed,
            },
          });
        } else {
          console.log(
            `firing succeed, current recv state: ${receiveState.stage.status}`,
          );
          receiveState.dispatch({ type: "succeeded" });
          deviceHistory.push(device);
        }
      })
      .catch((err) => {
        console.error(err);
        receiveState.dispatch({
          type: "failed",
          reason: {
            kind: "session_miss",
            message: JSON.stringify(structuredClone(err)),
          },
        });
      });
  }
  async stop_sharing() {
    return await stop_sharing();
  }
  async shutdown() {
    return await shutdown();
  }
}
