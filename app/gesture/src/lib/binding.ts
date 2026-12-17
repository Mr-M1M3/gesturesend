import { invoke } from "@tauri-apps/api/core";
import { type ServerInfo } from "./types/ServerState";
export async function announce_and_discover(alias: string, model: string) {
  await invoke("announce_and_discover", { alias, model });
}

export async function setup_mock_sending_server(alias: string, model: string) {
  await invoke("setup_mock_sending_server", { alias, model });
}

export type DiscoveredDevice = {
  alias: string;
  model: string;
  platform: string;
  url: string;
  fingerprint: string;
};

export async function get_discovered_devices(): Promise<DiscoveredDevice[]> {
  return await invoke("get_discovered_devices");
}

export async function start_sharing(paths: string[]): Promise<ServerInfo> {
  return await invoke("start_sharing_files", {
    paths,
  });
}

export async function stop_sharing() {
  return await invoke("stop_sharing");
}

export type ReceivedFile = {
  id: string;
  fileName: string; //my image.png,
  size: number; // bytes
  fileType: string;
  sha256?: string; // nullable
  preview?: string; // nullable
};
type PrepareDownloadResponse = {
  info: {
    alias: string;
    version: string;
    deviceModel?: string; // nullable
    deviceType?: "mobile" | "desktop" | "web" | "headless" | "server"; // mobile | desktop | web | headless | server, nullable
    fingerprint: string; // ignored in HTTPS mode
    download: true; // if download API (section 5.2, 5.3) is active (optional, default: false)
  };
  sessionId: string;
  files: Record<string, ReceivedFile>;
};
export async function prepare_download(
  origin: string,
): Promise<Partial<PrepareDownloadResponse>> {
  let prepare_download_resp = await invoke("prepare_download", {
    origin,
  });
  return JSON.parse(
    prepare_download_resp as string,
  ) as Partial<PrepareDownloadResponse>;
}

export async function shutdown() {
  return await invoke("shutdown");
}
