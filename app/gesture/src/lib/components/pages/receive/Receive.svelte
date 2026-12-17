<!-- ReceivePage.svelte -->
<script lang="ts">
  import { onMount, type Snippet } from "svelte";
  import { openPath } from "@tauri-apps/plugin-opener";
  import { convertFileSrc } from "@tauri-apps/api/core";
  import { filetype_to_media_kind } from "$lib/media-kind";

  import { Badge } from "$lib/components/ui/badge";
  import { Button } from "$lib/components/ui/button";
  import { Progress } from "$lib/components/ui/progress";
  import * as Card from "$lib/components/ui/card";

  // import MediaThumb from "./MediaThumb.svelte"; // see note below
  // import { AudioVideoThumb, ImageThumb } from "./MediaThumb";
  import type { DiscoveredDevice } from "$lib/types/DiscoveredDevice";
  import type { ReceiveStatus } from "@/states/receive.svelte";
  import { getContext, setContext } from "@/context";
  import type { ReceivedFile, SavedFile } from "@/types/ReceivedFile";

  import SectionHeader from "../shared/SectionHeader.svelte";
  import StatusBadge from "../shared/StatusBadge.svelte";
  import ReceiveStatusPanel from "./ReceiveStatusPanel.svelte";
  import ReceivedFilesDialog from "./ReceivedFilesDialog.svelte";
  import TransferErrorDialog from "./TransferErrorDialog.svelte";
  import MonitorSmartphone from "@lucide/svelte/icons/monitor-smartphone";
  import { getContext as getAppContext } from "@/context";
  import DiscoveredDevicesDialog from "./DiscoveredDevicesDialog.svelte";
  import DeviceHistory from "./DeviceHistory.svelte";
  import DeviceDetailDialog from "./DeviceDetailDialog.svelte";
  import {
    summarizeHistory,
    type Receipt,
    type ReceiptFormat,
  } from "./received";
  import { savedFiles, receipts, deviceHistory } from "@/states/receive.svelte";
  import { discoveredDevices } from "@/states/discovery.svelte";
  type Props = {
    receiveState: ReceiveStatus;
    armed: boolean;
    activeGesture: string | null;
  };

  let { receiveState, armed, activeGesture }: Props = $props();

  let defSaveDir = $state<string | null>(null);

  const progressPercent = $derived(
    receiveState.stage.status === "receiving" &&
      Number.isFinite(receiveState.stage.progress)
      ? Math.round(Math.min(1, Math.max(0, receiveState.stage.progress)) * 100)
      : 0,
  );

  const nf = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
  const df = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  function formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes < 0) return "—";
    if (bytes < 1024) return `${bytes} B`;
    const units = ["KB", "MB", "GB", "TB", "PB"];
    let value = bytes;
    let i = -1;
    do {
      value /= 1024;
      i += 1;
    } while (value >= 1024 && i < units.length - 1);
    return `${nf.format(value)} ${units[i]}`;
  }

  function formatSavedAt(value: string): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : df.format(date);
  }

  function shorten(value: string, start = 12, end = 8): string {
    if (value.length <= start + end + 1) return value;
    return `${value.slice(0, start)}…${value.slice(-end)}`;
  }

  function getExtension(fileName: string): string {
    const name = fileName.split(/[\\/]/).pop() ?? fileName;
    const dot = name.lastIndexOf(".");
    if (dot <= 0 || dot === name.length - 1) return "FILE";
    return name.slice(dot + 1).toUpperCase();
  }

  // ---- view state ----
  let filesOpen = $state(false);
  let errorsOpen = $state(false);

  // ---- devices ----
  // Opens only when the count crosses from ≤1 to >1 (the boolean derived
  // stops propagation otherwise). Writable, so the dialog can close it.
  const initiallyMany = discoveredDevices.size > 1;
  const manyDiscovered = $derived(discoveredDevices.size > 1);
  let devicesOpen = $derived(manyDiscovered && !initiallyMany);

  let detailOpen = $state(false);
  let detailKey = $state<string | null>(null);
  const deviceSummaries = $derived(summarizeHistory(deviceHistory, receipts));
  const detail = $derived(
    deviceSummaries.find((s) => s.key === detailKey) ?? null,
  );

  const fileFormat: ReceiptFormat = {
    bytes: formatBytes,
    savedAt: formatSavedAt,
    short: shorten,
    ext: getExtension,
  };
  const formatTime = (ts: number) => formatSavedAt(new Date(ts).toISOString());

  function showDevice(key: string) {
    detailKey = key;
    detailOpen = true;
  }

  // Auto-open the files dialog when an incoming transfer starts.
  let lastStatus: string | null = null;
  $effect(() => {
    const status = receiveState.stage.status;
    if (status === "receiving" && lastStatus !== "receiving") filesOpen = true;
    lastStatus = status;
  });

  const view = $derived.by(() => {
    const s = receiveState.stage;
    if (s.status === "receiving")
      return {
        mode: "receiving",
        tone: "busy",
        badge: "Receiving",
        title: `Receiving from ${s.from.alias}`,
        detail:
          "Your files are being transferred. Keep this page open until the transfer finishes.",
        from: s.from.alias,
      } as const;
    if (s.status === "failed")
      return {
        mode: "failed",
        tone: "error",
        badge: "Transfer error",
        title: "Couldn't complete the transfer",
        detail: `Transfer from ${s.from.alias} encountered a problem.`,
        from: s.from.alias,
      } as const;
    return {
      mode: "idle",
      tone: "idle",
      badge: "Ready",
      title: "Ready to receive",
      detail: "Waiting for a nearby sender.",
      from: null,
    } as const;
  });
</script>

<section
  aria-label="Receive files"
  class="flex h-full min-h-0 flex-col gap-6 lg:gap-8"
>
  <SectionHeader title={view.title} description={view.detail}>
    {#snippet badge()}
      <StatusBadge tone={view.tone} label={view.badge} />
    {/snippet}
    {#snippet aside()}
      <Button
        variant="outline"
        size="sm"
        class="rounded-full"
        onclick={() => (devicesOpen = true)}
      >
        <MonitorSmartphone data-icon="inline-start" />
        Nearby ({discoveredDevices.size})
      </Button>
    {/snippet}
  </SectionHeader>

  <ReceiveStatusPanel
    mode={view.mode}
    progress={progressPercent}
    savedCount={savedFiles.length}
    onShowFiles={() => (filesOpen = true)}
    onShowErrors={() => (errorsOpen = true)}
  />

  <DeviceHistory
    summaries={deviceSummaries}
    {formatTime}
    onSelect={showDevice}
  />
</section>

<ReceivedFilesDialog
  bind:open={filesOpen}
  {receipts}
  receiving={receiveState.stage.status === "receiving"}
  progress={progressPercent}
  from={view.from}
  saveDir={defSaveDir || "$DOWNLOAD/GestureSend"}
  format={fileFormat}
/>

{#if receiveState.stage.status === "failed"}
  <TransferErrorDialog
    bind:open={errorsOpen}
    from={receiveState.stage.from.alias}
    error={receiveState.stage.error}
  />
{/if}

<DiscoveredDevicesDialog bind:open={devicesOpen} devices={discoveredDevices} />
<DeviceDetailDialog
  bind:open={detailOpen}
  summary={detail}
  format={fileFormat}
  {formatTime}
/>
