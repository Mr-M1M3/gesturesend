import type { Media } from "@/types/Media";
import type { ServerState } from "@/types/ServerState";
import { writable } from "svelte/store";
export type SharedMedia = Media & { system_path: string };
export let serverState = writable<ServerState>({ status: "idle" });

export let server = $state({
    state: {status: "idle"}
});
export let openedMedia = writable<SharedMedia[]>([]);
export let focusedMediaIndex = writable(0);
export let selectedMediaPaths = writable(new Set<string>());
