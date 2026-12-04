import type { RefObject } from "react";
import type { GestureRecognizerStatus } from "../hooks/useGestureRecognizer";
import type {
  GestureEventType,
  TransitionEvent,
} from "../config/gesture-config";
import { HoldRing } from "./HoldRing";

const HOLD_LABEL: Record<GestureEventType, string> = {
  select: "Select",
  unselect: "Unselect",
  send: "Send",
  accept: "Accept",
  prev: "",
  next: "",
};

const ARMED_TEXT: Record<TransitionEvent, string> = {
  send: "Palm ready: close your fist to send",
  accept: "Fist ready: open your palm to accept",
};

interface Props {
  videoRef: RefObject<HTMLVideoElement>;
  canvasRef: RefObject<HTMLCanvasElement>;
  status: GestureRecognizerStatus;
}

export function CameraPanel({ videoRef, canvasRef, status }: Props) {
  const { camera, model, gesture, hold, armed } = status;
  const message =
    model.state === "error"
      ? model.message
      : camera.state === "starting" || model.state === "loading"
        ? "Starting camera and gesture model…"
        : camera.message;

  return (
    <div className="camera">
      <div className="camera-view">
        {/* Mirrored via CSS so left/right feel natural; swipe logic accounts for this. */}
        <video ref={videoRef} className="mirror" muted playsInline />
        <canvas ref={canvasRef} className="mirror overlay" />
        {message && <div className="camera-msg">{message}</div>}
        {hold && (
          <div className="ring-wrap">
            <HoldRing progress={hold.progress} label={HOLD_LABEL[hold.event]} />
          </div>
        )}
      </div>
      <div className="camera-label">Gesture: {gesture ?? "—"}</div>
      {armed && <div className="armed-hint">{ARMED_TEXT[armed]}</div>}
    </div>
  );
}
