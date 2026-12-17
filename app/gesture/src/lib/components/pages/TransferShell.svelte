<script lang="ts">
  import { onMount, type Snippet } from "svelte";
  import { fly } from "svelte/transition";
  import Download from "@lucide/svelte/icons/download";
  import Hand from "@lucide/svelte/icons/hand";
  import Send from "@lucide/svelte/icons/send";
  import * as Tabs from "$lib/components/ui/tabs";
  import { Badge } from "$lib/components/ui/badge";
  import type { ReceiveStatus } from "@/states/receive.svelte";
  import SharePage from "./share/SharePage.svelte";
  import Receive from "./receive/Receive.svelte";
  import { dur, ease } from "./shared/motion";

  type Hold = { event: "select" | "unselect"; progress: number } | null;
  type Props = {
    webcam: Snippet;
    hold: Hold;
    armed: boolean;
    activeGesture: string | null;
    receiveState: ReceiveStatus;
    tab?: string;
  };

  let {
    webcam,
    hold,
    armed,
    activeGesture,
    receiveState,
    tab = $bindable("share"),
  }: Props = $props();

  // Belt and braces: the document itself can never scroll.
  onMount(() => {
    const targets = [document.documentElement, document.body];
    targets.forEach((el) => el.classList.add("overflow-hidden"));
    return () =>
      targets.forEach((el) => el.classList.remove("overflow-hidden"));
  });
</script>

<div
  class="flex h-dvh max-h-dvh w-full flex-col gap-6 overflow-hidden bg-background p-4 text-foreground sm:p-6 lg:gap-8 lg:p-8"
>
  <header class="flex shrink-0 items-center justify-between gap-6">
    <div class="flex items-center gap-3">
      <span
        class="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground"
      >
        <Hand class="size-5" />
      </span>
      <p class="text-lg font-semibold tracking-tight">GestureSend</p>
    </div>
    <Badge
      variant={activeGesture ? "default" : "outline"}
      class="rounded-full px-3 py-1 {activeGesture
        ? 'bg-green-100 text-green-800'
        : ''}"
    >
      Gesture: {activeGesture ?? "not recognized"}
    </Badge>
  </header>

  <div
    class="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)] lg:grid-rows-[minmax(0,1fr)] lg:gap-8"
  >
    <!-- Region 1: tabs (only tab content changes) -->
    <Tabs.Root
      bind:value={tab}
      class="order-2 flex min-h-0 flex-col gap-6 overflow-hidden lg:order-1"
    >
      <Tabs.List class="w-full shrink-0 sm:w-fit">
        <Tabs.Trigger value="share" class="flex-1 gap-2 px-4">
          <Send />Share
        </Tabs.Trigger>
        <Tabs.Trigger value="receive" class="flex-1 gap-2 px-4">
          <Download />Receive
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="share" class="min-h-0 flex-1 overflow-hidden">
        {#if tab === "share"}
          <div
            class="h-full min-h-0"
            in:fly={{ y: 12, duration: dur(300), easing: ease }}
          >
            <SharePage {hold} {armed} {activeGesture} />
          </div>
        {/if}
      </Tabs.Content>
      <Tabs.Content value="receive" class="min-h-0 flex-1 overflow-hidden">
        {#if tab === "receive"}
          <div
            class="h-full min-h-0"
            in:fly={{ y: 12, duration: dur(300), easing: ease }}
          >
            <Receive {receiveState} {armed} {activeGesture} />
          </div>
        {/if}
      </Tabs.Content>
    </Tabs.Root>

    <!-- Region 2: webcam panel. Static sibling of Tabs; never inside a block. -->
    <aside
      aria-label="Camera"
      class="order-1 flex min-h-0 flex-col items-center gap-3 lg:order-2 lg:items-stretch"
    >
      <div
        class="hidden lg:block relative aspect-video h-32 overflow-hidden rounded-2xl border bg-muted sm:h-44 lg:h-auto lg:w-full"
      >
        {@render webcam()}
      </div>
      <p class="hidden text-xs text-muted-foreground lg:block">
        Keep your hand inside the frame to use gestures.
      </p>
    </aside>
  </div>
</div>
