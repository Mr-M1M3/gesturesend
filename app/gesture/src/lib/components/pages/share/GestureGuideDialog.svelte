<script lang="ts">
  import Hand from "@lucide/svelte/icons/hand";
  import * as Dialog from "$lib/components/ui/dialog";
  import { Badge } from "$lib/components/ui/badge";
  import { Button } from "$lib/components/ui/button";

  type Props = {
    activeGesture: string | null;
    armed: boolean;
    isBrowsingState: boolean;
    hasSelection: boolean;
    sharing: boolean;
  };

  let { activeGesture, armed, isBrowsingState, hasSelection, sharing }: Props = $props();
  let open = $state(false);

  const gestures = [
    { gesture: "Left hand pointing up", action: "Previous item" },
    { gesture: "Right hand pointing up", action: "Next item" },
    { gesture: "Thumb up (hold 0.7 s)", action: "Select current" },
    { gesture: "Thumb down (hold 0.7 s)", action: "Unselect current" },
  ];
</script>

<Button variant="ghost" size="icon" onclick={() => (open = true)} aria-label="Gesture guide" title="Gesture guide">
  <Hand />
</Button>

<Dialog.Root bind:open>
  <Dialog.Content class="flex max-h-[85dvh] flex-col gap-6 p-8 sm:max-w-md motion-reduce:animate-none">
    <Dialog.Header>
      <Dialog.Title>Gesture guide</Dialog.Title>
      <Dialog.Description>
        {activeGesture ? "Gestures are on." : "Gestures are off right now."}
      </Dialog.Description>
    </Dialog.Header>
    <div class="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto text-sm">
      {#if isBrowsingState}
        <dl class="flex flex-col gap-4">
          {#each gestures as g (g.gesture)}
            <div class="flex items-center justify-between gap-6">
              <dt class="font-medium text-foreground">{g.gesture}</dt>
              <dd class="text-muted-foreground">{g.action}</dd>
            </div>
          {/each}
        </dl>
        {#if hasSelection}
          <div class="flex flex-col gap-3 rounded-xl border bg-accent p-4 text-accent-foreground">
            <div class="flex items-center justify-between gap-4">
              <p class="font-semibold">Two-step start</p>
              <Badge variant={armed ? "default" : "outline"}>{armed ? "Step 2 of 2" : "Step 1 of 2"}</Badge>
            </div>
            <ol class="flex flex-col gap-1">
              <li class={armed ? "opacity-60" : "font-semibold"}>1. Show an open palm to arm {armed ? "(done)" : ""}</li>
              <li class={armed ? "font-semibold" : "opacity-60"}>2. Close your fist to start sharing</li>
            </ol>
          </div>
        {/if}
      {:else}
        <p class="text-muted-foreground">
          Gestures are paused while the server is {sharing ? "sharing" : "transitioning"}. Use Stop sharing to end the session.
        </p>
      {/if}
    </div>
  </Dialog.Content>
</Dialog.Root>
