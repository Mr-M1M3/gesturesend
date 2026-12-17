<script lang="ts">
  import { EVENT_TO_ACTION, type ViewerAction } from "@/config/gesture-config";
  import GestureRecognizer from "@/components/GestureRecognizer.svelte";
  import { getContext } from "@/context";
  import {
    openedMedia,
    serverState,
    focusedMediaIndex,
    selectedMediaPaths,
  } from "@/states/share.svelte";

  import TransferShell from "@/components/pages/TransferShell.svelte";
  import { gestureStatus } from "@/states/gesture.svelte";
  import { receiveState } from "@/states/receive.svelte";

  const cursorPrev = () => {
    $focusedMediaIndex = Math.max(0, $focusedMediaIndex - 1);
  };

  const cursorNext = () => {
    $focusedMediaIndex = Math.min(
      Math.max(0, $openedMedia.length - 1),
      $focusedMediaIndex + 1,
    );
  };

  const select = () => {
    if (!$openedMedia[$focusedMediaIndex]) {
      return;
    }
    selectedMediaPaths.update((p) => {
      p.add($openedMedia[$focusedMediaIndex].system_path);
      return new Set(p);
    });
  };

  const unSelect = () => {
    if (!$openedMedia[$focusedMediaIndex]) {
      // no media found on the selected dir
      return;
    }
    selectedMediaPaths.update((p) => {
      p.delete($openedMedia[$focusedMediaIndex].system_path);
      return new Set(p);
    });
  };

  const startSharing = async () => {
    if ($serverState.status === "idle") {
      $serverState = { status: "starting_server" };
      // TODO: handle errors by try catch
      const info = await localsend.share(Array.from($selectedMediaPaths));
      $serverState = { status: "sharing", info };
    }
  };

  const stopSharing = async () => {
    if ($serverState.status === "sharing") {
      $serverState = { status: "stopping_server" };
      await localsend.stop_sharing();
      $serverState = { status: "idle" };
      console.log("stopped, current status: ", $serverState);
    }
  };
  const navigateOrShareOnGesture = async (action: ViewerAction) => {
    switch (action) {
      case "previous":
        cursorPrev();
        break;
      case "next":
        cursorNext();
        break;
      case "select":
        select();
        break;
      case "unselect":
        unSelect();
        break;
      case "clear":
        selectedMediaPaths.update((p) => {
          p.clear();
          return new Set();
        });
        break;
      case "share":
        await startSharing();
        break;
      case "stop":
        await stopSharing();
        console.log("stop signal deliverred");
        break;
    }
  };
  let holdState = $derived.by(() => {
    if (!gestureStatus.hold) return null;
    if (
      !(gestureStatus.hold.event === "select") &&
      !(gestureStatus.hold.event === "unselect")
    )
      return null;
    return {
      event: gestureStatus.hold.event,
      progress: gestureStatus.hold.progress,
    };
  });
  const localsend = getContext().localsend;
</script>

<TransferShell
  armed={!!gestureStatus.armed}
  activeGesture={gestureStatus.gesture}
  hold={holdState}
  {receiveState}
>
  {#snippet webcam()}
    <GestureRecognizer
      onEvent={(e) => {
        if (e.type === "receive") {
          localsend.receive();
        } else {
          console.log(`gesture event: ${EVENT_TO_ACTION[e.type]}`);
          navigateOrShareOnGesture(EVENT_TO_ACTION[e.type]);
        }
      }}
      canEmit={() =>
        receiveState.stage.status !== "receiving" && $serverState.status === "idle"}
    />
  {/snippet}
</TransferShell>
