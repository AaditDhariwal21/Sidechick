/** Every drawing shares this outline, so avatars and cards look like one hand. */
export const INK = "#24102f";

export const inked = {
  stroke: INK,
  strokeWidth: 3.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;
