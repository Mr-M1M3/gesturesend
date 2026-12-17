import type { DiscoveredDevice } from "@/binding";
import { SvelteMap } from "svelte/reactivity";

export let discoveredDevices = new SvelteMap<string, DiscoveredDevice>();
