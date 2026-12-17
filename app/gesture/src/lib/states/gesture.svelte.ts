import type { GestureEventType } from "@/config/gesture-config";

import { type TransitionEvent } from "@/config/gesture-config";

export type CameraState =
  | "starting"
  | "active"
  | "denied"
  | "not-found"
  | "error"
  | "off";
  
export type ModelState = "loading" | "ready" | "error";

export type HoldInfo = {
  gesture: string;
  event: GestureEventType;
  progress: number; // 0..1, quantized
};

export type GestureRecognizerStatus = {
  camera: { state: CameraState; message: string | null };
  model: { state: ModelState; message: string | null };
  gesture: string | null;
  hold: HoldInfo | null;
  armed: TransitionEvent | null;
};
class Status implements GestureRecognizerStatus {
  camera = $state.raw<GestureRecognizerStatus["camera"]>({
    state: "starting",
    message: null,
  });
  model = $state.raw<GestureRecognizerStatus["model"]>({
    state: "loading",
    message: null,
  });
  gesture = $state<string | null>(null);
  hold = $state.raw<HoldInfo | null>(null);
  armed = $state.raw<TransitionEvent | null>(null);
}

export const gestureStatus = $state(new Status());
