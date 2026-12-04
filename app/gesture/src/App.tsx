import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { backend } from "./backend";
import { EVENT_TO_ACTION, type ViewerAction } from "./config/gesture-config";
import { useGestureRecognizer } from "./hooks/useGestureRecognizer";
import { useImageFolder, type ImageItem } from "./hooks/useImageFolder";
import {
  canPerform,
  initialTransferState,
  transferReducer,
  type PerformContext,
  type TransferState,
} from "./state/transfer-machine";
import {
  canPerformReceive,
  initialReceiveState,
  receiveReducer,
  type ReceiveUiAction,
} from "./state/receive-machine";
import { CameraPanel } from "./components/CameraPanel";
import { Preview, type Badge } from "./components/Preview";
import { ReceivePanel } from "./components/ReceivePanel";
import { StatusBar } from "./components/StatusBar";
import { ThumbnailGrid } from "./components/ThumbnailGrid";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

const ctxOf = (imgs: ImageItem[], i: number): PerformContext => ({
  hasImages: imgs.length > 0,
  currentPath: imgs[i]?.path,
});

function badgeFor(s: TransferState, path: string | undefined): Badge | null {
  if (!path) return null;
  switch (s.status) {
    case "idle":
      return null;
    case "selected":
      return s.paths.includes(path) ? "selected" : null;
    case "sending": {
      const i = s.paths.indexOf(path);
      if (i < 0) return null;
      if (i === s.current) return "sending";
      if (i > s.current) return "selected"; // queued
      return s.failed.some((f) => f.path === path) ? "error" : "done";
    }
    case "done":
      return s.paths.includes(path) ? "done" : null;
    case "error":
      if (s.failed.some((f) => f.path === path)) return "error";
      return s.paths.includes(path) ? "done" : null;
  }
}

export default function App() {
  const { images, folder, error: folderError, openFolder } = useImageFolder();
  const [index, setIndex] = useState(0);
  const [state, dispatch] = useReducer(transferReducer, initialTransferState);
  const [receive, dispatchReceive] = useReducer(
    receiveReducer,
    initialReceiveState,
  );

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sendingRef = useRef(false);
  const acceptingRef = useRef(false);

  // Always-fresh snapshot for callbacks that must stay stable (keyboard, gestures).
  const latest = useRef({ state, images, index, receive });
  latest.current = { state, images, index, receive };

  useEffect(() => {
    setIndex(0);
    dispatch({ type: "clear" });
  }, [images]);

  useEffect(
    () =>
      backend.onStatus((s) =>
        dispatch({ type: "progress", progress: s.progress }),
      ),
    [],
  );

  useEffect(
    () =>
      backend.onReceiveStatus((s) =>
        dispatchReceive({ type: "progress", progress: s.progress }),
      ),
    [],
  );

  // Incoming offers: one at a time. If busy, auto-reject the extra one.
  useEffect(
    () =>
      backend.onIncoming((offer) => {
        const r = latest.current.receive;
        if (r.status === "offered" || r.status === "receiving") {
          void backend.rejectFile(offer.id).catch(() => {});
          return;
        }
        dispatchReceive({ type: "offer", offer });
      }),
    [],
  );

  const perform = useCallback((action: ViewerAction) => {
    const { state: s, images: imgs, index: i } = latest.current;
    const path = imgs[i]?.path;
    if (!canPerform(action, s, ctxOf(imgs, i))) return;

    switch (action) {
      case "next":
      case "previous": {
        const delta = action === "next" ? 1 : -1;
        setIndex((cur) => Math.min(imgs.length - 1, Math.max(0, cur + delta)));
        break;
      }
      case "select":
        if (path) dispatch({ type: "select", path });
        break;
      case "unselect":
        if (path) dispatch({ type: "unselect", path });
        break;
      case "clear":
        dispatch({ type: "clear" });
        break;
      case "send": {
        if (s.status !== "selected" || sendingRef.current) return;
        sendingRef.current = true;
        const paths = s.paths;
        dispatch({ type: "start" });
        void (async () => {
          try {
            for (const p of paths) {
              try {
                const r = await backend.sendFile(p);
                dispatch(
                  r.ok
                    ? { type: "file-ok" }
                    : { type: "file-failed", error: r.error },
                );
              } catch (e) {
                dispatch({ type: "file-failed", error: errText(e) });
              }
            }
          } finally {
            sendingRef.current = false;
          }
        })();
        break;
      }
    }
  }, []);

  const performReceive = useCallback((action: ReceiveUiAction) => {
    const r = latest.current.receive;
    if (!canPerformReceive(action, r)) return;

    switch (action) {
      case "accept": {
        if (r.status !== "offered" || acceptingRef.current) return;
        acceptingRef.current = true;
        dispatchReceive({ type: "accept" });
        backend
          .acceptFile(r.offer.id)
          .then(
            (res) =>
              dispatchReceive(
                res.ok
                  ? {
                      type: "succeeded",
                      savedPath: res.savedPath,
                      message: res.message,
                    }
                  : { type: "failed", message: res.error },
              ),
            (e: unknown) =>
              dispatchReceive({ type: "failed", message: errText(e) }),
          )
          .finally(() => {
            acceptingRef.current = false;
          });
        break;
      }
      case "decline":
        if (r.status !== "offered") return;
        dispatchReceive({ type: "decline" });
        void backend.rejectFile(r.offer.id).catch(() => {});
        break;
      case "dismiss":
        dispatchReceive({ type: "dismiss" });
        break;
    }
  }, []);

  const gestures = useGestureRecognizer({
    videoRef,
    canvasRef,
    onEvent: (e) => {
      if (e.type === "accept") performReceive("accept");
      else perform(EVENT_TO_ACTION[e.type]);
    },
    canEmit: (t) => {
      const { state: s, images: imgs, index: i, receive: r } = latest.current;
      if (t === "accept") return canPerformReceive("accept", r);
      if (r.status === "offered") return false; // offer pending: only accept gesture live
      return canPerform(EVENT_TO_ACTION[t], s, ctxOf(imgs, i));
    },
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Pending offer takes Enter/Esc first.
      if (latest.current.receive.status === "offered" && !e.repeat) {
        if (e.key === "Enter") {
          e.preventDefault();
          performReceive("accept");
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          performReceive("decline");
          return;
        }
      }

      let action: ViewerAction | undefined;
      switch (e.key) {
        case "ArrowRight":
          action = "next";
          break;
        case "ArrowLeft":
          action = "previous";
          break;
        case "Enter": {
          if (e.repeat) return;
          const { state: s, images: imgs, index: i } = latest.current;
          const path = imgs[i]?.path;
          if (e.ctrlKey || e.metaKey) action = "send";
          else
            action =
              s.status === "selected" &&
              path !== undefined &&
              s.paths.includes(path)
                ? "unselect"
                : "select";
          break;
        }
        case "Escape":
          if (e.repeat) return;
          action = "clear";
          break;
        default:
          return;
      }
      e.preventDefault();
      perform(action);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [perform, performReceive]);

  const current = images[index];
  const ctx = ctxOf(images, index);
  const badge = badgeFor(state, current?.path);
  const markedPaths = useMemo<ReadonlySet<string>>(
    () =>
      new Set(
        state.status === "selected" || state.status === "sending"
          ? state.paths
          : [],
      ),
    [state],
  );
  const navLocked = state.status === "sending";
  const gesturesActive =
    gestures.camera.state === "active" && gestures.model.state === "ready";

  return (
    <div className="app">
      <header className="bar">
        <button
          onClick={() => void openFolder()}
          disabled={state.status === "sending"}
        >
          Open folder…
        </button>
        <span className="folder">{folder ?? "No folder selected"}</span>
        {images.length > 0 && (
          <span className="count">
            {index + 1} / {images.length}
          </span>
        )}
        {backend.devSimulateIncoming && (
          <button onClick={() => backend.devSimulateIncoming?.()}>
            Simulate incoming
          </button>
        )}
      </header>

      {folderError && <div className="notice">{folderError}</div>}

      <main className="main">
        <section className="left">
          <Preview image={current} badge={badge} />
          <ThumbnailGrid
            images={images}
            index={index}
            markedPaths={markedPaths}
            disabled={navLocked}
            onPick={setIndex}
          />
        </section>
        <aside className="right">
          <ReceivePanel
            receive={receive}
            armed={gestures.armed === "accept"}
            gesturesActive={gesturesActive}
            onAction={performReceive}
          />
          <CameraPanel
            videoRef={videoRef}
            canvasRef={canvasRef}
            status={gestures}
          />
          <ul className="help">
            <li>Left hand pointing up: previous · right hand: next</li>
            <li>Thumb up (hold): select image</li>
            <li>Thumb down (hold): unselect image</li>
            <li>Open palm, then closed fist: send selected</li>
            <li>Incoming file: fist, then open palm: accept</li>
          </ul>
        </aside>
      </main>

      <StatusBar state={state} ctx={ctx} onAction={perform} />
    </div>
  );
}
