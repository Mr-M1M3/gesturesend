<script lang="ts">
  import Radio from "@lucide/svelte/icons/radio";
  import { flip } from "svelte/animate";
  import { fly } from "svelte/transition";
  import type { DiscoveredDevice } from "$lib/types/DiscoveredDevice";
  import * as Dialog from "$lib/components/ui/dialog";
  import EmptyState from "../shared/EmptyState.svelte";
  import DeviceRow from "./DeviceRow.svelte";
  import { dur, ease, stagger } from "../shared/motion";
  import type { SvelteMap } from "svelte/reactivity";

  type Props = { open?: boolean; devices: SvelteMap<string, DiscoveredDevice> };

  let { open = $bindable(false), devices }: Props = $props();
</script>

<Dialog.Root bind:open>
  <Dialog.Content
    class="flex max-h-[85dvh] flex-col gap-6 p-8 sm:max-w-md motion-reduce:animate-none"
  >
    <Dialog.Header>
      <Dialog.Title>Nearby devices</Dialog.Title>
      <Dialog.Description>
        {devices.size} discovered so far.
      </Dialog.Description>
    </Dialog.Header>
    <div class="-mx-2 min-h-0 flex-1 overflow-y-auto px-2 py-1">
      {#if devices.size === 0}
        <EmptyState
          icon={Radio}
          title="No devices yet"
          description="Devices appear here as soon as they're discovered."
        />
      {:else}
        <ul class="flex flex-col gap-2">
          {#each devices.values() as device, i (device.fingerprint)}
            <li
              animate:flip={{ duration: dur(300) }}
              in:fly|global={{
                y: 12,
                duration: dur(300),
                delay: stagger(i),
                easing: ease,
              }}
            >
              <DeviceRow alias={device.alias} detail={device.fingerprint} />
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  </Dialog.Content>
</Dialog.Root>
