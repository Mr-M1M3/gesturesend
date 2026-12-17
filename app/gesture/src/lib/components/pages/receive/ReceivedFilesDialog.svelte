<script lang="ts">
  import Inbox from "@lucide/svelte/icons/inbox";
  import SearchX from "@lucide/svelte/icons/search-x";
  import { SvelteSet } from "svelte/reactivity";
  import { slide } from "svelte/transition";
  import * as Dialog from "$lib/components/ui/dialog";
  import { Button } from "$lib/components/ui/button";
  import EmptyState from "../shared/EmptyState.svelte";
  import ProgressDisplay from "../shared/ProgressDisplay.svelte";
  import FileFilters from "./FileFilters.svelte";
  import ReceiptGroups from "./ReceiptGroups.svelte";
  import {
    facets,
    groupReceipts,
    type Receipt,
    type ReceiptFormat,
    type SortKey,
  } from "./received";
  import { dur } from "../shared/motion";

  type Props = {
    open: boolean;
    receipts: Receipt[];
    receiving: boolean;
    progress: number;
    from: string | null;
    saveDir: string;
    format: ReceiptFormat;
  };

  let {
    open = $bindable(false),
    receipts,
    receiving,
    progress,
    from,
    saveDir,
    format,
  }: Props = $props();

  // Empty set = no filter. Source `receipts` is never mutated.
  const deviceFilter = new SvelteSet<string>();
  const kindFilter = new SvelteSet<string>();
  let sort = $state<SortKey>("newest");

  const options = $derived(facets(receipts));
  const groups = $derived(
    groupReceipts(receipts, { devices: deviceFilter, kinds: kindFilter, sort }),
  );

  const toggle = (set: SvelteSet<string>, value: string) =>
    set.has(value) ? set.delete(value) : set.add(value);

  function clearFilters() {
    deviceFilter.clear();
    kindFilter.clear();
  }
</script>

<Dialog.Root bind:open>
  <Dialog.Content
    class="flex max-h-[85dvh] flex-col gap-6 p-8 sm:max-w-4xl motion-reduce:animate-none"
  >
    <Dialog.Header>
      <Dialog.Title>
        {receiving && from ? `Receiving from ${from}` : "Received files"}
      </Dialog.Title>
      <Dialog.Description>
        Saved to <code class="break-all font-mono">"{saveDir}"</code>
      </Dialog.Description>
    </Dialog.Header>

    {#if receipts.length > 0}
      <FileFilters
        devices={options.devices}
        kinds={options.kinds}
        {deviceFilter}
        {kindFilter}
        onToggleDevice={(key) => toggle(deviceFilter, key)}
        onToggleKind={(kind) => toggle(kindFilter, kind)}
        bind:sort
      />
    {/if}

    {#if receiving}
      <div transition:slide={{ duration: dur(250) }}>
        <ProgressDisplay value={progress} label="Transfer progress" />
      </div>
    {/if}

    <div
      class="-mx-2 flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto px-2 py-2"
    >
      {#if receipts.length === 0}
        <EmptyState
          icon={Inbox}
          title={receiving ? "Files are on the way" : "No files received yet"}
          description="Each file appears here as soon as it is saved."
        />
      {:else if groups.length === 0}
        <EmptyState
          icon={SearchX}
          title="No files match these filters"
          description="Try other devices or file types."
        >
          {#snippet action()}
            <Button variant="outline" onclick={clearFilters}>
              Clear filters
            </Button>
          {/snippet}
        </EmptyState>
      {:else}
        <ReceiptGroups {groups} {format} />
      {/if}
    </div>
  </Dialog.Content>
</Dialog.Root>
