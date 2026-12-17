<script lang="ts">
  import { flip } from "svelte/animate";
  import { scale } from "svelte/transition";
  import ReceivedFileTile from "./ReceivedFileTile.svelte";
  import type { ReceiptFormat, ReceiptGroup } from "./received";
  import { dur, ease, stagger } from "../shared/motion";

  let { groups, format }: { groups: ReceiptGroup[]; format: ReceiptFormat } =
    $props();
</script>

<div class="flex flex-col gap-8">
  {#each groups as group (group.key)}
    <section
      animate:flip={{ duration: dur(300) }}
      aria-label={group.alias}
      class="flex flex-col gap-4"
    >
      <header class="flex items-baseline justify-between gap-4 border-b pb-2">
        <h3 class="truncate text-sm font-semibold text-foreground">
          {group.alias}
        </h3>
        <span class="shrink-0 text-xs tabular-nums text-muted-foreground">
          {group.items.length}
          {group.items.length === 1 ? "file" : "files"}
        </span>
      </header>
      <div class="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
        {#each group.items as receipt, index (receipt.file.saved_at)}
          <div
            animate:flip={{ duration: dur(300) }}
            in:scale|global={{
              start: 0.9,
              duration: dur(350),
              delay: stagger(index),
              easing: ease,
            }}
          >
            <ReceivedFileTile {receipt} {format} />
          </div>
        {/each}
      </div>
    </section>
  {/each}
</div>
