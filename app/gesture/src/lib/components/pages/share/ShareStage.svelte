<script lang="ts">
  import FolderOpen from "@lucide/svelte/icons/folder-open";
  import LoaderCircle from "@lucide/svelte/icons/loader-circle";
  import { fade, scale } from "svelte/transition";
  import { ext_to_media_kind } from "@/media-kind";
  import type { SharedMedia } from "@/states/share.svelte";
  import { cn } from "$lib/utils";
  import EmptyState from "../shared/EmptyState.svelte";
  import MediaThumb from "../shared/MediaThumb.svelte";
  import HoldOverlay from "./HoldOverlay.svelte";
  import SessionCard from "./SessionCard.svelte";
  import { dur, ease } from "../shared/motion";

  type Props = {
    session: { alias: string; fingerprint: string } | null;
    media: SharedMedia | null;
    selected: boolean;
    confirm: { type: "added" | "removed"; seq: number } | null;
    confirmClass: string;
    pendingLabel: string | null;
    hold: { event: "select" | "unselect" } | null;
    holdFill: number;
  };

  let { session, media, selected, confirm, confirmClass, pendingLabel, hold, holdFill }: Props =
    $props();
</script>

<div class="grid min-h-0 flex-1 overflow-hidden">
  {#if session}
    <div
      class="col-start-1 row-start-1 min-h-0"
      in:scale={{ start: 0.96, duration: dur(350), easing: ease }}
      out:fade={{ duration: dur(200) }}
    >
      <SessionCard alias={session.alias} fingerprint={session.fingerprint} />
    </div>
  {:else}
    <div
      class="col-start-1 row-start-1 min-h-0"
      in:fade={{ duration: dur(300) }}
      out:fade={{ duration: dur(200) }}
    >
      {#key confirm ? `preview-${confirm.seq}` : "preview-steady"}
        <div
          class={cn(
            "relative size-full overflow-hidden rounded-2xl border bg-muted transition-shadow duration-300 motion-reduce:transition-none",
            selected && "border-primary ring-4 ring-primary/25",
            confirmClass,
          )}
        >
          {#if media}
            {#key media.system_path}
              <div class="size-full" in:fade={{ duration: dur(250) }}>
                <MediaThumb system_path={media.system_path} name={media.name} kind={media.kind} label={ext_to_media_kind(media.name)} />
              </div>
            {/key}
          {:else}
            <EmptyState
              icon={FolderOpen}
              title="Open a folder to begin"
              description="Choose a folder of photos, videos or music, then browse and select with gestures."
            />
          {/if}

          {#if pendingLabel}
            <div
              transition:fade={{ duration: dur(200) }}
              class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/85 backdrop-blur-sm"
            >
              <LoaderCircle class="size-7 animate-spin text-primary motion-reduce:animate-none" />
              <p class="text-sm font-medium text-foreground">{pendingLabel}</p>
            </div>
          {/if}

          {#if hold}
            <HoldOverlay event={hold.event} fill={holdFill} />
          {/if}

          {#if confirm}
            <div
              class="pointer-events-none absolute bottom-4 left-4 hidden rounded-md border border-primary bg-background px-2.5 py-1 text-xs font-semibold text-foreground motion-reduce:block"
            >
              {confirm.type === "added" ? "Confirmed: Selected" : "Confirmed: Unselected"}
            </div>
          {/if}
        </div>
      {/key}
    </div>
  {/if}
</div>
