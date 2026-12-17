<script lang="ts">
  import Inbox from "@lucide/svelte/icons/inbox";
  import * as Dialog from "$lib/components/ui/dialog";
  import EmptyState from "../shared/EmptyState.svelte";
  import ReceivedFileTile from "./ReceivedFileTile.svelte";
  import type { DeviceSummary, ReceiptFormat } from "./received";

  type Props = {
    open?: boolean;
    summary: DeviceSummary | null;
    format: ReceiptFormat;
    formatTime: (ts: number) => string;
  };

  let {
    open = $bindable(false),
    summary,
    format,
    formatTime,
  }: Props = $props();
</script>

<Dialog.Root bind:open>
  <Dialog.Content
    class="flex max-h-[85dvh] flex-col gap-6 p-8 sm:max-w-3xl motion-reduce:animate-none"
  >
    <Dialog.Header>
      <Dialog.Title>{summary?.device.alias ?? "Device"}</Dialog.Title>
      <Dialog.Description>
        {summary?.lastReceivedAt
          ? `Last received ${formatTime(summary.lastReceivedAt)}`
          : "Receive time unknown"}
      </Dialog.Description>
    </Dialog.Header>
    {#if summary}
      <dl
        class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 rounded-xl bg-muted p-4 text-sm"
      >
        <dt class="text-muted-foreground">Name</dt>
        <dd class="truncate text-foreground">{summary.device.alias}</dd>
        <dt class="text-muted-foreground">Fingerprint</dt>
        <dd class="break-all font-mono text-xs text-foreground">
          {summary.device.fingerprint}
        </dd>
        <dt class="text-muted-foreground">Files</dt>
        <dd class="tabular-nums text-foreground">{summary.receipts.length}</dd>
        <!-- TODO: confirm field: add other DiscoveredDevice fields (model, fingerprint…) once confirmed. -->
      </dl>
      <div class="-mx-2 min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {#if summary.receipts.length === 0}
          <EmptyState
            icon={Inbox}
            title="No files on record"
            description="Files saved from this device will appear here."
          />
        {:else}
          <div class="grid grid-cols-2 gap-6 sm:grid-cols-3">
            {#each summary.receipts as receipt (receipt.file.saved_at)}
              <ReceivedFileTile {receipt} {format} />
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  </Dialog.Content>
</Dialog.Root>
