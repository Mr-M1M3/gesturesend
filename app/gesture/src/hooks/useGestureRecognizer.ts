import { useEffect, useRef, useState, type RefObject } from "react";
import {
  DrawingUtils,
  FilesetResolver,
  GestureRecognizer,
  type GestureRecognizerResult,
} from "@mediapipe/tasks-vision";
import {
  GESTURE_CONFIG as C,
  GESTURE_TO_EVENT,
  TRANSITION_EVENTS,
  TRANSITION_GESTURES,
  type GestureEvent,
  type GestureEventType,
  type TransitionEvent,
} from "../config/gesture-config";

export type CameraState =
  "starting" | "active" | "denied" | "not-found" | "error" | "off";
export type ModelState = "loading" | "ready" | "error";

export interface HoldInfo {
  gesture: string;
  event: GestureEventType;
  progress: number; // 0..1, quantized
}

export interface GestureRecognizerStatus {
  camera: { state: CameraState; message: string | null };
  model: { state: ModelState; message: string | null };
  gesture: string | null;
  hold: HoldInfo | null;
  /** Transition whose "from" pose was seen; the "to" pose now fires it. */
  armed: TransitionEvent | null;
}

interface Options {
  videoRef: RefObject<HTMLVideoElement>;
  canvasRef: RefObject<HTMLCanvasElement>;
  onEvent: (event: GestureEvent) => void;
  /** Lets the app veto events that are invalid in the current state (no ring, no emit). */
  canEmit: (type: GestureEventType) => boolean;
}

interface HoldState {
  gesture: string;
  event: GestureEventType;
  startedAt: number;
  lastSeenAt: number;
  fired: boolean;
}

interface Tracker {
  since: number | null;
  lastSeen: number;
}

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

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
      frameRate: { ideal: C.targetFps },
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
  const fileset = await FilesetResolver.forVisionTasks(C.wasmPath);
  const make = (delegate: "GPU" | "CPU") =>
    GestureRecognizer.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: C.modelPath, delegate },
      runningMode: "VIDEO",
      numHands: C.numHands,
    });
  try {
    return await make(C.delegate);
  } catch {
    return await make("CPU");
  }
}

export function useGestureRecognizer({
  videoRef,
  canvasRef,
  onEvent,
  canEmit,
}: Options): GestureRecognizerStatus {
  const [camera, setCamera] = useState<GestureRecognizerStatus["camera"]>({
    state: "starting",
    message: null,
  });
  const [model, setModel] = useState<GestureRecognizerStatus["model"]>({
    state: "loading",
    message: null,
  });
  const [gesture, setGesture] = useState<string | null>(null);
  const [hold, setHold] = useState<HoldInfo | null>(null);
  const [armed, setArmed] = useState<TransitionEvent | null>(null);

  const onEventRef = useRef(onEvent);
  const canEmitRef = useRef(canEmit);
  onEventRef.current = onEvent;
  canEmitRef.current = canEmit;

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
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
      accept: { since: null, lastSeen: -Infinity },
      send: { since: null, lastSeen: -Infinity },
    };

    const cleanup = () => {
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      // Only detach video if it still holds OUR stream (StrictMode: another run may own it).
      if (stream && video.srcObject === stream) video.srcObject = null;
      stream = null;
      recognizer?.close();
      recognizer = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };

    const processResult = (result: GestureRecognizerResult, now: number) => {
      const category = result.gestures[0]?.[0];
      const landmarks = result.landmarks[0];

      // Landmark overlay (canvas is mirrored via CSS, so draw unmirrored here).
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
        category.score >= C.minScore &&
        category.categoryName !== "None"
          ? category.categoryName
          : null;
      setGesture(name);

      // ---- Transitions (accept: fist -> palm, send: palm -> fist) ----
      const T = C.transition;
      const inCooldown = now - lastTransitionAt < T.cooldownMs;
      let firedEvt = null as TransitionEvent | null;
      let armedEvt = null as TransitionEvent | null;
      for (const ev of TRANSITION_EVENTS) {
        const tr = trackers[ev];
        const g = TRANSITION_GESTURES[ev];
        if (inCooldown || !canEmitRef.current(ev)) {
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
        setArmed(null);
        onEventRef.current({ type: firedEvt });
      } else {
        setArmed(armedEvt);
      }

      // ---- Point (left hand Pointing_Up = prev, right hand = next) ----
      const handLabel = result.handedness[0]?.[0]?.categoryName;
      const pointEvt: "prev" | "next" | null =
        name === C.point.gesture && handLabel
          ? (handLabel === "Left")
            ? "prev"
            : "next"
          : null;
      if (pointEvt && canEmitRef.current(pointEvt)) {
        if (pointSince === null || pointSide !== pointEvt) {
          pointSince = now;
          pointSide = pointEvt;
        }
        if (
          now - pointSince >= C.point.holdMs &&
          now - lastPointAt >= C.point.repeatMs
        ) {
          lastPointAt = now;
          onEventRef.current({ type: pointEvt });
        }
      } else {
        pointSince = null;
      }
      // ---- Held gestures (select / unselect) ----
      const eventType = name ? GESTURE_TO_EVENT[name] : undefined;
      const usable =
        name !== null &&
        eventType !== undefined &&
        now - lastHoldEventAt >= C.holdCooldownMs &&
        canEmitRef.current(eventType);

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
          const p = Math.min(1, (now - holdState.startedAt) / C.holdMs);
          if (p >= 1) {
            holdState.fired = true;
            lastHoldEventAt = now;
            setHold(null);
            onEventRef.current({ type: holdState.event });
          } else {
            const q = Math.round(p * 20) / 20;
            const h = holdState;
            setHold((prev) =>
              prev && prev.gesture === h.gesture && prev.progress === q
                ? prev
                : { gesture: h.gesture, event: h.event, progress: q },
            );
          }
        }
      } else if (holdState && now - holdState.lastSeenAt > C.holdGraceMs) {
        holdState = null;
        setHold(null);
      }
    };

    const tick = () => {
      const rec = recognizer;
      if (cancelled || !rec) return;
      raf = requestAnimationFrame(tick);
      if (video.readyState < 2 || video.currentTime === lastVideoTime) return; // no new camera frame
      lastVideoTime = video.currentTime;
      const now = performance.now();
      if (now <= lastTs) return; // MediaPipe needs strictly increasing timestamps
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

      if (modelRes.status === "rejected") {
        setModel({
          state: "error",
          message: `Gesture model failed to load (${errMsg(modelRes.reason)}). Check public/mediapipe/gesture_recognizer.task and public/mediapipe/wasm/.`,
        });
      } else {
        setModel({ state: "ready", message: null });
      }

      if (camRes.status === "rejected") {
        setCamera(classifyCameraError(camRes.reason));
      }

      if (!stream || !recognizer) {
        cleanup(); // e.g. model failed but camera opened: release the camera
        if (camRes.status === "fulfilled")
          setCamera({ state: "off", message: null });
        return;
      }

      try {
        video.srcObject = stream;
        await video.play();
      } catch (e) {
        if (!cancelled) {
          setCamera({
            state: "error",
            message: `Could not start video: ${errMsg(e)}`,
          });
          cleanup();
        }
        return;
      }
      if (cancelled) return;
      setCamera({ state: "active", message: null });
      raf = requestAnimationFrame(tick);
    })();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [videoRef, canvasRef]);

  return { camera, model, gesture, hold, armed };
}
