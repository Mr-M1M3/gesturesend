<script lang="ts">
  import { flip } from "svelte/animate";
  import { fly } from "svelte/transition";
  import * as Dialog from "$lib/components/ui/dialog";
  import DeviceRow from "./DeviceRow.svelte";
  import type { DeviceSummary } from "./received";
  import { dur, ease, stagger } from "../shared/motion";

  type Props = {
    open?: boolean;
    summaries: DeviceSummary[];
    formatTime: (ts: number) => string;
    onSelect: (key: string) => void;
  };

  let {
    open = $bindable(false),
    summaries,
    formatTime,
    onSelect,
  }: Props = $props();

  const describe = (s: DeviceSummary) =>
    `${s.receipts.length} ${s.receipts.length === 1 ? "file" : "files"}` +
    (s.lastReceivedAt ? `, last ${formatTime(s.lastReceivedAt)}` : "");
</script>

<Dialog.Root bind:open>
  <Dialog.Content
    class="flex max-h-[85dvh] flex-col gap-6 p-8 sm:max-w-md motion-reduce:animate-none"
  >
    <Dialog.Header>
      <Dialog.Title>Received from {summaries.length} devices</Dialog.Title>
      <Dialog.Description>
        Pick a device to see what it sent.
      </Dialog.Description>
    </Dialog.Header>
    <ul
      class="-mx-2 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 py-1"
    >
      {#each summaries as s, i (s.key)}
        <li
          animate:flip={{ duration: dur(300) }}
          in:fly|global={{
            y: 12,
            duration: dur(300),
            delay: stagger(i),
            easing: ease,
          }}
        >
          <DeviceRow
            alias={s.device.alias}
            detail={describe(s)}
            onclick={() => onSelect(s.key)}
          />
        </li>
      {/each}
    </ul>
  </Dialog.Content>
</Dialog.Root>
