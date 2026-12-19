// The one place the reveal's sounds will play from. Each cue fires once, at
// its moment, on a phone that is watching live; a phone catching up after
// reconnecting skips the ones already past. Nothing plays yet: sound comes in
// a later stage.

import type { Cue } from "./revealPlan";

export function playCue(_cue: Cue): void {}
