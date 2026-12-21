// Where a small popover goes, next to the button that opened it.

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Between the popover and its button. */
const GAP = 6;
/** Always left clear at the edges of the screen. */
const EDGE = 8;

/**
 * Under the button if there is room for it in the panel, otherwise above it. If
 * the panel has room for neither, it may reach past the panel, but never off the
 * screen. Its right edge lines up with the button's unless that is too far left.
 */
export function placePopover(
  button: Box,
  size: { width: number; height: number },
  panel: Box,
  screen: { width: number; height: number },
): { left: number; top: number } {
  const under = button.bottom + GAP;
  const above = button.top - GAP - size.height;
  const top =
    under + size.height <= panel.bottom - EDGE || above < panel.top + EDGE ? under : above;
  const keep = (at: number, length: number, room: number) =>
    Math.max(EDGE, Math.min(at, room - length - EDGE));
  return {
    left: keep(Math.max(button.right - size.width, panel.left + EDGE), size.width, screen.width),
    top: keep(top, size.height, screen.height),
  };
}
