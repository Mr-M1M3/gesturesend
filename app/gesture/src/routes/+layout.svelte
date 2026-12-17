<script lang="ts">
  import { LocalSend } from "@/localsend";
  import { setContext, getContext } from "@/context";
  import { onMount } from "svelte";
  import {
    announce_and_discover,
    setup_mock_sending_server,
    type ReceivedFile,
  } from "@/binding";
  import "../app.css";
  import { BaseDirectory, exists, mkdir } from "@tauri-apps/plugin-fs";
  import { generateAlias } from "@/generateAlias";
  import { receiveState } from "@/states/receive.svelte";
  import { savedFiles, receipts, deviceHistory } from "@/states/receive.svelte";
  import { discoveredDevices } from "@/states/discovery.svelte";
  let localsend = new LocalSend();
  setContext({
    localsend,
  });

  onMount(async () => {
    let receive_folder_exists = await exists("GestureSend", {
      baseDir: BaseDirectory.Download,
    });
    if (!receive_folder_exists) {
      await mkdir("GestureSend", {
        baseDir: BaseDirectory.Download,
      });
    }
    let alias = localStorage.getItem("alias") || generateAlias();
    localStorage.setItem("alias", alias);
    let announced = false;
    // survives hmr
    if (!announced) {
      await announce_and_discover(alias, "model");
      if (import.meta.env.DEV) {
        // await setup_mock_sending_server(generateAlias(), "model");
      }
      announced = true;
    }
    localsend.onDiscover((device) => {
      discoveredDevices.set(device.fingerprint, device);
    });
  });

  onMount(() => {
    localsend.discover();
    let stop_discovering = setInterval(async () => {
      await localsend.discover();
    }, 30000);
    return () => {
      clearInterval(stop_discovering);
    };
  });
  let { children } = $props();
</script>

<main>
  {@render children()}
</main>
