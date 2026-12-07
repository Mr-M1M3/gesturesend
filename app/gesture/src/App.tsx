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
import { useImageFolder } from "./hooks/useMediaFolder";
import type { Media } from "./types/Media.type";
import {
  canPerform,
  initialTransferState,
  transferReducer,
  type PerformContext,
  type TransferState,
} from "./state/transfer-machine";
import {
  canPerformReceive,
  initial_recv_state,
  initialReceiveState,
  receiveReducer,
  recvReducer,
  type ReceiveUiAction,
} from "./state/receive-machine";
import { CameraPanel } from "./components/CameraPanel";
import { Preview, type Badge } from "./components/Preview";
import { ReceivePanel } from "./components/ReceivePanel";
import {
  ReceivedOverlay,
  type ReceivedItem,
} from "./components/ReceivedOverlay";
import { StatusBar } from "./components/StatusBar";
import { ThumbnailGrid } from "./components/ThumbnailGrid";
import { sendFile } from "./backend/server";
import { ReceivedFile } from "./utils/localsend";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

const ctxOf = (media: Media[], i: number): PerformContext => ({
  hasMedia: media.length > 0,
  currentPath: media[i]?.src,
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
  const { media, folder, error: folderError, openFolder } = useImageFolder();
  const [index, setIndex] = useState(0);
  const [state, dispatch] = useReducer(transferReducer, initialTransferState);
  const [receive, dispatchReceive] = useReducer(
    receiveReducer,
    initialReceiveState,
  );

  const [recvState, dispatchRecvState] = useReducer(recvReducer, initial_recv_state);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sendingRef = useRef(false);
  const acceptingRef = useRef(false);
  const [received, setReceived] = useState<ReceivedItem[]>([]);
  const [overlay, setOverlay] = useState(false);
  const overlayRef = useRef(false);
  overlayRef.current = overlay;
  // Always-fresh snapshot for callbacks that must stay stable (keyboard, gestures).
  const latest = useRef({ state, media, index, receive });
  latest.current = { state, media, index, receive };

  useEffect(() => {
    setIndex(0);
    dispatch({ type: "clear" });
  }, [media]);

  useEffect(
    () =>
      backend.onStatus((s) =>
        dispatch({ type: "progress", progress: s.progress }),
      ),
    [],
  );

  // Incoming ooffersffers: one at a time. If busy, auto-reject the extra one.
  // useEffect(
  //   () =>
  //     backend.onIncoming((offer) => {
  //       const r = latest.current.receive;
  //       if (r.status === "awaiting_approval" || r.status === "receiving") {
  //         void backend.rejectFile(offer.id).catch(() => {});
  //         return;
  //       }
  //     }),
  //   [],
  // );

  useEffect(() => {
    backend.onDiscover((device) => {
      const r = latest.current.receive;
      console.dir(r);
      if (r.status === "awaiting_approval" || r.status === "receiving") {
        return;
      }

      dispatchReceive({ type: "discovered", from: device });
    });
  }, []);

  const perform = useCallback((action: ViewerAction) => {
    const { state: s, media: media, index: i } = latest.current;
    const path = media[i]?.system_path;
    if (!canPerform(action, s, ctxOf(media, i))) return;
    switch (action) {
      case "next":
      case "previous": {
        const delta = action === "next" ? 1 : -1;
        setIndex((cur) => Math.min(media.length - 1, Math.max(0, cur + delta)));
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
        (async () => {
          try {
            // we send all the file at once
            let data = await sendFile(paths);
            // but because the original implementation by claude (see below )
            // sent files one by one, we have to dispatch for every file
            // otherwise the statusbar says wrong info like not all files were sent and gets
            // stuck in sending status
            // I CAN'T THINK OF ANY OTHER FIXES BECAUSE IDK REACT
            if (data.is_ok()) {
              for (let _ in paths) {
                dispatch({ type: "file-ok" });
              }
            } else {
              for (let _ in paths) {
                dispatch({
                  type: "file-failed",
                  error: data.err_value().map(JSON.stringify).unwrap(),
                });
              }
            }
          } catch (err) {
            dispatch({
              type: "file-failed",
              error: errText(err),
            });
          } finally {
            sendingRef.current = false;
          }
        })();
        // implementation by claude
        // void (async () => {
        //   try {

        //     for (const p of paths) {
        //       try {
        //         const r = await backend.sendFile(p);
        //         dispatch(
        //           r.ok
        //             ? { type: "file-ok" }
        //             : { type: "file-failed", error: r.error },
        //         );
        //       } catch (e) {
        //         dispatch({ type: "file-failed", error: errText(e) });
        //       }
        //     }
        //   } finally {
        //     sendingRef.current = false;
        //   }
        // })();
        break;
      }
    }
  }, []);

  const performReceive = useCallback((action: ReceiveUiAction) => {
    const r = latest.current.receive;
    if (!canPerformReceive(action, r)) return;

    switch (action) {
      // case "accept": {
      //   if (r.status !== "awaiting_approval" || acceptingRef.current) return;
      //   acceptingRef.current = true;
      //   dispatchReceive({ type: "accept" });
      //   backend
      //     .acceptFile(r.offer.id)
      //     .then((res) => {
      //       if (res.ok) {
      //         const src =
      //           res.previewUrl ??
      //           (res.savedPath ? convertFileSrc(res.savedPath) : null);
      //         if (src) {
      //           setReceived((p) => [
      //             ...p,
      //             {
      //               id: r.offer.id,
      //               name: r.offer.name,
      //               src,
      //               path: res.savedPath,
      //             },
      //           ]);
      //           setOverlay(true);
      //         }
      //         dispatchReceive({
      //           type: "succeeded",
      //           savedPath: res.savedPath,
      //           message: res.message,
      //         });
      //       } else dispatchReceive({ type: "failed", message: res.error });
      //     })
      //     .finally(() => {
      //       acceptingRef.current = false;
      //     });
      //   break;
      // }

      case "accept": {
        if (r.status !== "awaiting_approval" || acceptingRef.current) return;
        acceptingRef.current = true;
        dispatchReceive({ type: "accept" });
        backend
          .get_session(r.from.url)
          .then(async (session) => {
            let failed = new Map<ReceivedFile, string>();
            let progress = 0;
            let total_download_size = 0;
            for (let file of Object.values(session.files || {})) {
              total_download_size += file.size;
            }
            for (let file of Object.values(session.files || {})) {
              console.log("downloading: ");
              console.dir(file);
              try {
                let download_server_origin =
                  r.from.url.charAt(r.from.url.length - 1) === "/"
                    ? r.from.url.substring(0, r.from.url.length - 1)
                    : r.from.url;
                let saved_at = await backend.download(
                  `${download_server_origin}/api/localsend/v2/download?sessionId=${session.sessionId}&fileId=${file.id}`,
                  file.fileName,
                  (_, downloaded) => {
                    progress += downloaded / total_download_size;
                    dispatchReceive({ type: "progress", progress });
                  },
                );
                setReceived((p) => [
                  ...p,
                  {
                    ...file,
                    saved_at,
                  },
                ]);
                setOverlay(true);
                dispatchReceive({
                  type: "succeeded",
                  savedPath: saved_at,
                });
              } catch (err) {
                failed.set({ ...file }, JSON.stringify(structuredClone(err)));
              }
            }
            dispatchReceive({
              type: "failed",
              reason: {
                kind: "file_download",
                file: failed,
              },
            });
          })
          .catch((err) => {
            console.error(err);
            dispatchReceive({
              type: "failed",
              reason: {
                kind: "session_miss",
                message: JSON.stringify(structuredClone(err)),
              },
            });
          })
          .finally(() => {
            acceptingRef.current = false;
          });
        break;
      }

      case "decline":
        if (r.status !== "awaiting_approval") return;
        dispatchReceive({ type: "decline" });
        // void backend.rejectFile(r.offer.id).catch(() => {});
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
      const { state: s, media: media, index: i, receive: r } = latest.current;
      if (t === "accept") return canPerformReceive("accept", r);
      if (r.status === "awaiting_approval") return false; // offer pending: only accept gesture live
      return canPerform(EVENT_TO_ACTION[t], s, ctxOf(media, i));
    },
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && overlayRef.current) {
        e.preventDefault();
        setOverlay(false);
        return;
      }
      // Pending offer takes Enter/Esc first.
      if (latest.current.receive.status === "awaiting_approval" && !e.repeat) {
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
          const { state: s, media: media, index: i } = latest.current;
          const path = media[i]?.src;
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

  const current = media[index];
  const ctx = ctxOf(media, index);
  const badge = badgeFor(state, current?.src);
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
        {media.length > 0 && (
          <span className="count">
            {index + 1} / {media.length}
          </span>
        )}
        {received.length > 0 && !overlay && (
          <button onClick={() => setOverlay(true)}>
            Received ({received.length})
          </button>
        )}

        <button
          onClick={async () => {
            console.log("receiving");
            backend.discover();
          }}
        >
          Simulate incoming
        </button>
      </header>

      {folderError && <div className="notice">{folderError}</div>}

      <main className="main">
        <section className="left">
          <Preview media={current} badge={badge} />
          <ThumbnailGrid
            media={media}
            index={index}
            markedPaths={markedPaths}
            disabled={navLocked}
            onPick={setIndex}
          />
          {overlay && received.length > 0 && (
            <ReceivedOverlay
              items={received}
              onClose={() => setOverlay(false)}
              onClear={() => {
                setReceived([]);
                setOverlay(false);
              }}
            />
          )}
        </section>
        <aside className="right">
          <ReceivePanel receive={receive} onAction={performReceive} />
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
