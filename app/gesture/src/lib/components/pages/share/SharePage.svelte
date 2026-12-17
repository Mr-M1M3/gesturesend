<script lang="ts">
  import Check from "@lucide/svelte/icons/check";
  import ChevronLeft from "@lucide/svelte/icons/chevron-left";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import FolderOpen from "@lucide/svelte/icons/folder-open";
  import Hand from "@lucide/svelte/icons/hand";
  import Loader2 from "@lucide/svelte/icons/loader-circle";
  import Play from "@lucide/svelte/icons/play";
  import Radio from "@lucide/svelte/icons/radio";
  import ShieldCheck from "@lucide/svelte/icons/shield-check";
  import Square from "@lucide/svelte/icons/square";
  import ThumbsDown from "@lucide/svelte/icons/thumbs-down";
  import ThumbsUp from "@lucide/svelte/icons/thumbs-up";
  import X from "@lucide/svelte/icons/x";

  import { Badge } from "@/components/ui/badge";
  import { Button } from "@/components/ui/button";
  import * as Card from "@/components/ui/card";
  import { Kbd } from "@/components/ui/kbd";
  import { Progress } from "@/components/ui/progress";
  import { Separator } from "@/components/ui/separator";
  import { ext_to_media_kind } from "@/media-kind";
  import { open } from "@tauri-apps/plugin-dialog";
  import { readDir } from "@tauri-apps/plugin-fs";
  import { convertFileSrc } from "@tauri-apps/api/core";
  import { getContext, setContext } from "@/context";
  import { onDestroy, type Snippet } from "svelte";
  import {
    serverState,
    type SharedMedia,
    openedMedia,
    focusedMediaIndex,
    selectedMediaPaths,
  } from "@/states/share.svelte";

  import SectionHeader from "../shared/SectionHeader.svelte";
  import StatusBadge from "../shared/StatusBadge.svelte";
  import ShareStage from "./ShareStage.svelte";
  import MediaNavigator from "./MediaNavigator.svelte";
  import ShareActions from "./ShareActions.svelte";
  import MediaBrowserDialog from "./MediaBrowserDialog.svelte";
  import GestureGuideDialog from "./GestureGuideDialog.svelte";

  let localsend = getContext().localsend;

  type Hold = { event: "select" | "unselect"; progress: number } | null;

  type SharePageProps = {
    hold: Hold;
    armed: boolean;
    activeGesture: string | null;
  };

  let isServerBusy = $derived($serverState.status !== "idle");
  let isSharing = $derived($serverState.status === "sharing");

  let folder = $state<string | null>(null);
  let error = $state<string | null>(null);
  let canStart = $derived(!isServerBusy && $selectedMediaPaths.size > 0);
  let canStop = $derived(isSharing);

  let focusedMediaSafeIndex = $derived(
    $openedMedia.length > 0
      ? Math.min(Math.max(0, $focusedMediaIndex), $openedMedia.length - 1)
      : 0,
  );
  let focusedMedia = $derived(
    $openedMedia.length > 0 ? $openedMedia[focusedMediaSafeIndex] : null,
  );

  let isFocusedMediaSelected = $derived(
    focusedMedia ? $selectedMediaPaths.has(focusedMedia.system_path) : false,
  );

  let isBrowsingState = $derived(
    $serverState.status === "idle" || $selectedMediaPaths.size > 0,
  );
  let isPendingState = $derived(
    $serverState.status === "starting_server" ||
      $serverState.status === "stopping_server",
  );

  let canOpenFolder = $derived(isBrowsingState);
  let canNavigate = $derived(isBrowsingState && $openedMedia.length > 1);
  let canToggleSelect = $derived(isBrowsingState && focusedMedia !== null);
  let canClear = $derived(!isServerBusy && $selectedMediaPaths.size > 0);

  const clamp01 = (v: number) =>
    Number.isNaN(v) ? 0 : Math.min(1, Math.max(0, v));

  function isEditableTarget(t: EventTarget | null): boolean {
    if (!(t instanceof HTMLElement)) return false;
    if (t.isContentEditable) return true;
    const tag = t.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  }

  function isInteractiveActivationTarget(t: EventTarget | null): boolean {
    if (!(t instanceof HTMLElement)) return false;
    return Boolean(
      t.closest("button, a[href], [role='button'], [role='link']"),
    );
  }

  async function openFolder() {
    try {
      const picked = await open({
        directory: true,
        multiple: false,
        title: "Choose an image folder",
      });
      if (typeof picked !== "string") return;

      const entries = await readDir(picked);
      const sep = picked.includes("\\") ? "\\" : "/";
      const base = picked.endsWith(sep) ? picked : picked + sep;

      // const items: SharedMedia[] = [];
      for (const e of entries) {
        if (!e.isFile) continue;
        const kind = ext_to_media_kind(e.name);
        if (!kind) continue;
        openedMedia.update((p) => {
          return [
            ...p,
            {
              name: e.name,
              src: convertFileSrc(base + e.name),
              kind,
              system_path: base + e.name,
            },
          ];
        });
        console.log(`media list updated`);
        console.dir($openedMedia);
      }

      // $openedMedia = items;
      folder = picked;
      error = $openedMedia.length
        ? null
        : "No media files found in that folder.";
    } catch (e) {
      error = `Could not open folder: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
  let { hold, armed, activeGesture }: SharePageProps = $props();
  // Fill ratio (0..100) for the directional bar
  const clampedHold = $derived(hold ? clamp01(hold.progress) : 0);
  const holdFill = $derived(
    hold ? (hold.event === "select" ? clampedHold : 1 - clampedHold) * 100 : 0,
  );

  // ---- ANIMATION: selection-change pulse ----
  let prevPaths = new Set<string>();
  let seq = 0;
  let recentChange = $state<{
    path: string;
    type: "added" | "removed";
    seq: number;
  } | null>(null);

  $effect(() => {
    const current = $selectedMediaPaths;
    let changedPath: string | null = null;
    let changeType: "added" | "removed" | null = null;

    for (const p of current) {
      if (!prevPaths.has(p)) {
        changedPath = p;
        changeType = "added";
        break;
      }
    }
    if (!changedPath) {
      for (const p of prevPaths) {
        if (!current.has(p)) {
          changedPath = p;
          changeType = "removed";
          break;
        }
      }
    }
    prevPaths = new Set(current);

    if (changedPath && changeType) {
      recentChange = { path: changedPath, type: changeType, seq: ++seq };
      const timer = window.setTimeout(() => (recentChange = null), 650);
      return () => window.clearTimeout(timer);
    }
  });

  // ---- Animation: scroll active tile into view ----
  let tileRefs: Array<HTMLButtonElement | null> = [];
  $effect(() => {
    if ($openedMedia.length === 0) return;
    tileRefs[focusedMediaSafeIndex]?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: "auto",
    });
  });

  const currentConfirm = $derived(
    focusedMedia && recentChange?.path === focusedMedia.system_path
      ? recentChange
      : null,
  );

  const ANIM_SELECT =
    "animate-[share-confirm-select_600ms_ease-out] motion-reduce:animate-none";
  const ANIM_UNSELECT =
    "animate-[share-confirm-unselect_600ms_ease-out] motion-reduce:animate-none";

  async function startSharing() {
    if (canStart) {
      $serverState = { status: "starting_server" };
      // TODO: handle errors by try catch
      const info = await localsend.share(Array.from($selectedMediaPaths));
      $serverState = { status: "sharing", info };
    }
  }

  async function stopSharing() {
    if (isSharing) {
      $serverState = { status: "stopping_server" };
      await localsend.stop_sharing();
      $serverState = { status: "idle" };
      console.log("server stopped, now at status: ", $serverState);
    }
  }

  // ---- keyboard ----
  async function handleKeyDown(e: KeyboardEvent) {
    if (isEditableTarget(e.target)) return;
    const mod = e.ctrlKey || e.metaKey;

    if (mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "o") {
      if (e.repeat || !canOpenFolder) return;
      e.preventDefault();
      await openFolder();
      return;
    }

    if (mod && !e.altKey && !e.shiftKey && e.key === "Enter") {
      if (e.repeat) return;
      if (canStart) {
        e.preventDefault();
        await startSharing();
      } else if (canStop) {
        e.preventDefault();
        await stopSharing();
      }
      return;
    }

    if (mod || e.altKey) return;

    switch (e.key) {
      case "Enter":
        if (
          e.repeat ||
          isInteractiveActivationTarget(e.target) ||
          !canToggleSelect
        )
          return;
        e.preventDefault();
        if (!focusedMedia) return;
        if (isFocusedMediaSelected) {
          selectedMediaPaths.update((p) => {
            p.delete(focusedMedia?.system_path);
            return p;
          });
        } else {
          selectedMediaPaths.update((p) => {
            p.add(focusedMedia?.system_path);
            return p;
          });
        }
        break;
      case "Escape":
        if (e.repeat || !canClear) return;
        e.preventDefault();
        selectedMediaPaths.set(new Set());
        break;
      case "ArrowLeft":
        if (!canNavigate) return;
        e.preventDefault();
        $focusedMediaIndex -= 1; // clamping handles index out of bounds
        break;
      case "ArrowRight":
        if (!canNavigate) return;
        e.preventDefault();
        $focusedMediaIndex += 1;
        break;
    }
  }
  // ---- status banner ----
  const statusDisplay = $derived.by(() => {
    switch ($serverState.status) {
      case "idle":
        if ($selectedMediaPaths.size > 0) {
          return {
            title: `${$selectedMediaPaths.size} ${$selectedMediaPaths.size === 1 ? "item" : "items"} selected — ready to share`,
            detail: "Add more items or start the local server for peers.",
            badge: `${$selectedMediaPaths.size} Selected`,
          };
        }
        return {
          title:
            $openedMedia.length === 0
              ? "Ready — open a folder to browse media"
              : "Browsing — select one or more items to share",
          detail:
            $openedMedia.length === 0
              ? "Choose a local folder to load media files."
              : `${$openedMedia.length} ${$openedMedia.length === 1 ? "item" : "items"} available. Select files, then start sharing.`,
          badge: "Idle",
        };
      case "starting_server":
        return {
          title: "Starting local server…",
          detail: "Initializing peer session. Controls are temporarily locked.",
          badge: "Starting",
        };
      case "sharing":
        return {
          title: `Sharing live as ${$serverState.info.alias}`,
          detail:
            "Peers can now connect. Ask them to verify the fingerprint below.",
          badge: "Sharing Live",
        };
      case "stopping_server":
        return {
          title: "Stopping local server…",
          detail: "Closing peer connections. Controls are temporarily locked.",
          badge: "Stopping",
        };
    }
  });
  onDestroy(async () => {
    try {
      await stopSharing();
    } catch (err) {
      console.error(
        `couldn't stop server while destroying Share page sue the following error.`,
      );
      console.error(err);
    }
  });

  // ---- view handlers (bodies moved verbatim from the former inline handlers) ----
  function focusPrevious() {
    $focusedMediaIndex -= 1;
  }

  function focusNext() {
    $focusedMediaIndex += 1;
  }

  function toggleFocusedSelection() {
    selectedMediaPaths.update((p) => {
      focusedMedia &&
        (isFocusedMediaSelected
          ? p.delete(focusedMedia?.system_path)
          : p.add(focusedMedia?.system_path));
      return p;
    });
  }

  function clearSelection() {
    selectedMediaPaths.set(new Set());
  }

  function selectTile(i: number) {
    focusedMediaIndex.set(i);
    focusedMedia &&
      selectedMediaPaths.update((p) => {
        isFocusedMediaSelected
          ? p.delete(focusedMedia.system_path)
          : p.add(focusedMedia.system_path);
        return p;
      });
  }
</script>

<svelte:window
  onkeydown={handleKeyDown}
  onbeforeunload={async () => {
    await localsend.shutdown();
  }}
/>

<section
  aria-label="Share files"
  class="flex h-full min-h-0 flex-col gap-6 select-none lg:gap-8"
>
  <SectionHeader title={statusDisplay.title} description={statusDisplay.detail}>
    {#snippet badge()}
      <StatusBadge
        tone={isSharing ? "live" : isPendingState ? "busy" : "idle"}
        label={statusDisplay.badge}
      />
    {/snippet}
    {#snippet aside()}
      <Badge variant="outline" class="rounded-full px-3 py-1 tabular-nums">
        {$selectedMediaPaths.size} selected
      </Badge>
    {/snippet}
  </SectionHeader>

  <ShareStage
    session={$serverState.status === "sharing" ? $serverState.info : null}
    media={focusedMedia}
    selected={isFocusedMediaSelected}
    confirm={currentConfirm}
    confirmClass={currentConfirm?.type === "added"
      ? ANIM_SELECT
      : currentConfirm?.type === "removed"
        ? ANIM_UNSELECT
        : ""}
    pendingLabel={isPendingState
      ? $serverState.status === "starting_server"
        ? "Starting server…"
        : "Stopping server…"
      : null}
    hold={hold && focusedMedia && isBrowsingState ? hold : null}
    {holdFill}
  />

  <MediaNavigator
    name={focusedMedia?.name ?? null}
    position={$openedMedia.length > 0
      ? `${focusedMediaSafeIndex + 1} of ${$openedMedia.length}`
      : "0 of 0"}
    selected={isFocusedMediaSelected}
    {canNavigate}
    canToggle={canToggleSelect}
    muted={isSharing}
    onPrevious={focusPrevious}
    onNext={focusNext}
    onToggle={toggleFocusedSelection}
  />

  <ShareActions
    hasMedia={$openedMedia.length > 0}
    isIdle={$serverState.status === "idle"}
    armHint={activeGesture &&
    $selectedMediaPaths.size > 0 &&
    $serverState.status === "idle"
      ? armed
        ? "Close your fist to start sharing"
        : "Show an open palm to arm"
      : null}
    {canOpenFolder}
    {canClear}
    {canStart}
    {canStop}
    onOpenFolder={openFolder}
    onClear={clearSelection}
    onStart={startSharing}
    onStop={stopSharing}
  >
    {#snippet tools()}
      <MediaBrowserDialog
        media={$openedMedia}
        selected={$selectedMediaPaths}
        focused={focusedMediaSafeIndex}
        busy={!isBrowsingState}
        hold={hold && isBrowsingState ? hold : null}
        {holdFill}
        {recentChange}
        animSelect={ANIM_SELECT}
        animUnselect={ANIM_UNSELECT}
        {tileRefs}
        onTileClick={selectTile}
      />
      <GestureGuideDialog
        {activeGesture}
        {armed}
        {isBrowsingState}
        hasSelection={$selectedMediaPaths.size > 0}
        sharing={$serverState.status === "sharing"}
      />
    {/snippet}
  </ShareActions>
</section>
