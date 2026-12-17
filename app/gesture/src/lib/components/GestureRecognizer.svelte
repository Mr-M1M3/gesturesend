<script lang="ts">
  import HoldRing from "./HoldRing.svelte";
  import {
    DrawingUtils,
    FilesetResolver,
    GestureRecognizer,
    type GestureRecognizerResult,
  } from "@mediapipe/tasks-vision";
  import {
    GESTURE_CONFIG,
    GESTURE_TO_EVENT,
    TRANSITION_EVENTS,
    TRANSITION_GESTURES,
    type GestureEvent,
    type GestureEventType,
    type TransitionEvent,
  } from "../config/gesture-config";
  import { onMount } from "svelte";
  import {
    gestureStatus,
    type CameraState,
    type HoldInfo,
  } from "@/states/gesture.svelte";
  import Spinner from "./pages/shared/Spinner.svelte";

  type Props = {
    onEvent: (event: GestureEvent) => void;
    canEmit: (type: GestureEventType) => boolean;
  };
  let { onEvent, canEmit }: Props = $props();
  let video: HTMLVideoElement;
  let canvas: HTMLCanvasElement;

  type HoldState = {
    gesture: string;
    event: GestureEventType;
    startedAt: number;
    lastSeenAt: number;
    fired: boolean;
  };
  type Tracker = {
    since: number | null;
    lastSeen: number;
  };

  const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

  async function openCamera(): Promise<MediaStream> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new DOMException(
        "Camera API is not available in this webview.",
        "NotSupportedError",
      );
    }
    return navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: GESTURE_CONFIG.targetFps },
      },
      audio: false,
    });
  }

  function classifyCameraError(e: unknown): {
    state: CameraState;
    message: string;
  } {
    const name = e instanceof DOMException ? e.name : "";
    if (name === "NotAllowedError" || name === "SecurityError") {
      return {
        state: "denied",
        message:
          "Camera permission denied. Allow camera access in your OS settings. Keyboard and mouse still work.",
      };
    }
    if (
      name === "NotFoundError" ||
      name === "DevicesNotFoundError" ||
      name === "OverconstrainedError"
    ) {
      return {
        state: "not-found",
        message: "No camera found. Keyboard and mouse still work.",
      };
    }
    return { state: "error", message: `Camera error: ${errMsg(e)}` };
  }

  async function createRecognizer(): Promise<GestureRecognizer> {
    const fileset = await FilesetResolver.forVisionTasks(
      GESTURE_CONFIG.wasmPath,
    );
    const make = (delegate: "CPU" | "GPU") =>
      GestureRecognizer.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: GESTURE_CONFIG.modelPath, delegate },
        runningMode: "VIDEO",
        numHands: GESTURE_CONFIG.numHands,
      });
    try {
      return await make(GESTURE_CONFIG.delegate);
    } catch {
      return await make("CPU");
    }
  }
  onMount(() => {
    const ctx = canvas?.getContext("2d");
    if (!video || !canvas || !ctx) return;

    let cancelled = false;
    let raf = 0;
    let stream: MediaStream | null = null;
    let recognizer: GestureRecognizer | null = null;
    const drawing = new DrawingUtils(ctx);

    let lastVideoTime = -1;
    let lastTs = -1;
    let lastHoldEventAt = -Infinity;
    let pointSince: number | null = null;
    let pointSide: string | null = null;
    let lastPointAt = -Infinity;
    let lastTransitionAt = -Infinity;
    let holdState: HoldState | null = null;
    const trackers: Record<TransitionEvent, Tracker> = {
      receive: { since: null, lastSeen: -Infinity },
      share: { since: null, lastSeen: -Infinity },
    };

    const setHold = (next: HoldInfo | null) => {
      const prev = gestureStatus.hold;
      if (next === prev) return;
      if (
        next &&
        prev &&
        prev.gesture === next.gesture &&
        prev.progress === next.progress
      )
        return;
      gestureStatus.hold = next;
    };

    const cleanup = () => {
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      if (stream && video.srcObject === stream) video.srcObject = null;
      stream = null;
      recognizer?.close();
      recognizer = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };

    const processResult = (result: GestureRecognizerResult, now: number) => {
      const category = result.gestures[0]?.[0];
      const landmarks = result.landmarks[0];

      if (canvas.width !== video.videoWidth) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (landmarks) {
        drawing.drawConnectors(landmarks, GestureRecognizer.HAND_CONNECTIONS, {
          color: "#00e5a0",
          lineWidth: 3,
        });
        drawing.drawLandmarks(landmarks, {
          color: "#ffffff",
          lineWidth: 1,
          radius: 3,
        });
      }

      const name =
        category &&
        category.score >= GESTURE_CONFIG.minScore &&
        category.categoryName !== "None"
          ? category.categoryName
          : null;
      gestureStatus.gesture = name;

      // ---- Transitions ----
      const T = GESTURE_CONFIG.transition;
      const inCooldown = now - lastTransitionAt < T.cooldownMs;
      let firedEvt: TransitionEvent | null = null;
      let armedEvt: TransitionEvent | null = null;
      for (const ev of TRANSITION_EVENTS) {
        const tr = trackers[ev];
        const g = TRANSITION_GESTURES[ev];
        if (inCooldown || !canEmit(ev)) {
          tr.since = null;
          continue;
        }
        if (name === g.from) {
          if (tr.since === null || now - tr.lastSeen > T.maxGapMs)
            tr.since = now;
          tr.lastSeen = now;
        } else if (tr.since !== null && now - tr.lastSeen > T.maxGapMs) {
          tr.since = null;
        }
        const ready =
          tr.since !== null &&
          now - tr.lastSeen <= T.maxGapMs &&
          tr.lastSeen - tr.since >= T.minFromMs;
        if (ready && name === g.to) {
          if (!firedEvt) firedEvt = ev;
        } else if (ready && !armedEvt) {
          armedEvt = ev;
        }
      }
      if (firedEvt) {
        lastTransitionAt = now;
        lastHoldEventAt = now;
        for (const ev of TRANSITION_EVENTS) trackers[ev].since = null;
        gestureStatus.armed = null;
        onEvent({ type: firedEvt });
      } else {
        gestureStatus.armed = armedEvt;
      }

      // ---- Point (left = prev, right = next) ----
      const handLabel = result.handedness[0]?.[0]?.categoryName;
      const pointEvt: "prev" | "next" | null =
        name === GESTURE_CONFIG.point.gesture && handLabel
          ? handLabel === "Left"
            ? "prev"
            : "next"
          : null;
      if (pointEvt && canEmit(pointEvt)) {
        if (pointSince === null || pointSide !== pointEvt) {
          pointSince = now;
          pointSide = pointEvt;
        }
        if (
          now - pointSince >= GESTURE_CONFIG.point.holdMs &&
          now - lastPointAt >= GESTURE_CONFIG.point.repeatMs
        ) {
          lastPointAt = now;
          onEvent({ type: pointEvt });
        }
      } else {
        pointSince = null;
      }

      // ---- Held gestures (select / unselect) ----
      const eventType = name ? GESTURE_TO_EVENT[name] : undefined;
      const usable =
        name !== null &&
        eventType !== undefined &&
        now - lastHoldEventAt >= GESTURE_CONFIG.holdCooldownMs &&
        canEmit(eventType);

      if (usable && name && eventType) {
        if (!holdState || holdState.gesture !== name) {
          holdState = {
            gesture: name,
            event: eventType,
            startedAt: now,
            lastSeenAt: now,
            fired: false,
          };
        } else {
          holdState.lastSeenAt = now;
        }
        if (!holdState.fired) {
          const p = Math.min(
            1,
            (now - holdState.startedAt) / GESTURE_CONFIG.holdMs,
          );
          if (p >= 1) {
            holdState.fired = true;
            lastHoldEventAt = now;
            setHold(null);
            onEvent({ type: holdState.event });
          } else {
            setHold({
              gesture: holdState.gesture,
              event: holdState.event,
              progress: Math.round(p * 20) / 20,
            });
          }
        }
      } else if (
        holdState &&
        now - holdState.lastSeenAt > GESTURE_CONFIG.holdGraceMs
      ) {
        holdState = null;
        setHold(null);
      }
    };

    const tick = () => {
      const rec = recognizer;
      if (cancelled || !rec) return;
      raf = requestAnimationFrame(tick);
      if (video.readyState < 2 || video.currentTime === lastVideoTime) return;
      lastVideoTime = video.currentTime;
      const now = performance.now();
      if (now <= lastTs) return;
      lastTs = now;
      let result: GestureRecognizerResult;
      try {
        result = rec.recognizeForVideo(video, now);
      } catch {
        return;
      }
      processResult(result, now);
    };

    void (async () => {
      const [camRes, modelRes] = await Promise.allSettled([
        openCamera(),
        createRecognizer(),
      ]);
      if (camRes.status === "fulfilled") stream = camRes.value;
      if (modelRes.status === "fulfilled") recognizer = modelRes.value;
      if (cancelled) {
        cleanup();
        return;
      }

      gestureStatus.model =
        modelRes.status === "rejected"
          ? {
              state: "error",
              message: `Gesture model failed to load (${errMsg(modelRes.reason)}). Check public/mediapipe/gesture_recognizer.task and public/mediapipe/wasm/.`,
            }
          : { state: "ready", message: null };

      if (camRes.status === "rejected")
        gestureStatus.camera = classifyCameraError(camRes.reason);

      if (!stream || !recognizer) {
        cleanup();
        if (camRes.status === "fulfilled")
          gestureStatus.camera = { state: "off", message: null };
        return;
      }

      try {
        video.srcObject = stream;
        await video.play();
      } catch (e) {
        if (!cancelled) {
          gestureStatus.camera = {
            state: "error",
            message: `Could not start video: ${errMsg(e)}`,
          };
          cleanup();
        }
        return;
      }
      if (cancelled) return;
      gestureStatus.camera = { state: "active", message: null };
      raf = requestAnimationFrame(tick);
    })();

    return () => {
      cancelled = true;
      cleanup();
    };
  });

  const HOLD_LABEL: Record<GestureEventType, string> = {
    select: "Select",
    unselect: "Unselect",
    share: "Share",
    receive: "Receive",
    prev: "",
    next: "",
  };

  const ARMED_TEXT: Record<TransitionEvent, string> = {
    share: "Palm ready: close your fist to share",
    receive: "Fist ready: open your palm to accept",
  };

  const message = $derived(
    gestureStatus.model.state === "error"
      ? gestureStatus.model.message
      : gestureStatus.camera.state === "starting" ||
          gestureStatus.model.state === "loading"
        ? "Starting camera and gesture model…"
        : gestureStatus.camera.message,
  );
</script>

<div class="h-full w-full flex flex-col gap-3 p-2">
  <div class="camera-view relative aspect-video overflow-hidden h-full w-full">
    <!-- Mirrored via CSS so left/right feel natural; swipe logic accounts for this. -->
    <video
      bind:this={video}
      class="-scale-x-100 relative h-full w-full object-contain inset-0"
      muted
      playsinline
    ></video>
    <canvas
      bind:this={canvas}
      class="-scale-x-100 absolute z-10 overlay h-full w-full object-contain inset-0"
    ></canvas>
    {#if message}
      <div class="absolute flex justify-center items-center p-3 text-sm">
        {message}
      </div>
    {/if}
  </div>
  <div class="bg-0">
    <div class="text-xs opacity-80">
      Gesture: {gestureStatus.gesture ?? "—"}
    </div>

    {#if gestureStatus.hold}
      <div class="ring-wrap">
        <Spinner />
      </div>
    {/if}
  </div>
</div>

<style>
  .ring-wrap {
    position: absolute;
    right: 8px;
    bottom: 8px;
  }
</style>
