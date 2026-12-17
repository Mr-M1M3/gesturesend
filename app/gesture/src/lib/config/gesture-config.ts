// Single place to retune gestures. All thresholds and the gesture->action mapping live here.

export type GestureEventType =
  | "prev"
  | "next"
  | "select"
  | "unselect"
  | "share"
  | "receive";

export interface GestureEvent {
  type: GestureEventType;
}

export type ViewerAction =
  | "next"
  | "previous"
  | "select"
  | "unselect"
  | "share"
  | "clear"
  | "stop";

export const GESTURE_CONFIG = {
  // Local assets (served from /public). No CDN.
  modelPath: "public/mediapipe/gesture_recognizer.task",
  wasmPath: "public/mediapipe/wasm",
  delegate: "CPU", // falls back to CPU automatically if GPU init fails
  numHands: 1,
  targetFps: 30,

  // Minimum MediaPipe category score for a gesture to count.
  minScore: 0.65,

  // Held gestures (select / unselect)
  holdMs: 700, // how long to hold
  holdGraceMs: 200, // tolerated dropout before the hold resets
  holdCooldownMs: 900, // pause after any hold event fires

  point: {
    gesture: "Pointing_Up",
    holdMs: 150, // pose must be steady this long
    repeatMs: 700, // re-fire interval while held
  },

  // Transition gestures (accept / send): "from" pose, then "to" pose.
  transition: {
    minFromMs: 250, // "from" pose must be seen at least this long
    maxGapMs: 1000, // max time between last "from" frame and the "to" frame
    cooldownMs: 1500, // pause after any transition fires (stops accept -> send chaining)
  },
} as const;

// Transition events: MediaPipe built-in categories only.
export const TRANSITION_GESTURES = {
  receive: { from: "Closed_Fist", to: "Open_Palm" }, // receive an incoming file
  share: { from: "Open_Palm", to: "Closed_Fist" }, // send all selected files
} as const;

export type TransitionEvent = keyof typeof TRANSITION_GESTURES;
export const TRANSITION_EVENTS = Object.keys(
  TRANSITION_GESTURES,
) as TransitionEvent[];

// MediaPipe built-in category -> held event.
export const GESTURE_TO_EVENT: Readonly<
  Record<string, GestureEventType | undefined>
> = {
  Thumb_Up: "select",
  Thumb_Down: "unselect",
};

// Send-flow event -> viewer action. swipe-left = hand moves to the user's left = next image.
// "accept" is not here: it drives the receive flow (see App.tsx).
export const EVENT_TO_ACTION: Readonly<
  Record<Exclude<GestureEventType, "receive">, ViewerAction>
> = {
  prev: "previous",
  next: "next",
  select: "select",
  unselect: "unselect",
  share: "share",
};
