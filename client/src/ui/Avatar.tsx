import type { Avatar as AvatarChoice } from "@sidechick/shared";
import type { CSSProperties, ReactNode } from "react";
import { INK, inked } from "./ink";

// Everyone has a heart-shaped head and is always glancing at someone.
// Drawn on a 100 x 100 square in flat color with thick ink, like the cards.
// Every part has the options in AVATAR_OPTIONS, and any of them go together.

/** Body color and its shaded side. */
const COLORS: readonly { body: string; shaded: string }[] = [
  { body: "#ff9e7a", shaded: "#e0704f" },
  { body: "#ffd84d", shaded: "#e0a91f" },
  { body: "#9be564", shaded: "#63b83a" },
  { body: "#45d6a5", shaded: "#1fa37a" },
  { body: "#5cc2f2", shaded: "#2c8fc4" },
  { body: "#7f93ff", shaded: "#5366d6" },
  { body: "#c39bff", shaded: "#9468dd" },
  { body: "#ff8fc7", shaded: "#dd5f9f" },
  { body: "#b97a4b", shaded: "#8c5530" },
  { body: "#f1e6da", shaded: "#cbb8a8" },
];

/** The booth's curtain behind the player: a choice of its own. */
const BACKDROPS: readonly string[] = [
  "#1f6f78",
  "#b8336a",
  "#7a3e9d",
  "#f0a830",
  "#2f7f5f",
  "#3a4fa3",
  "#f2d16b",
  "#d1495b",
];

/** sRGB to CIELAB, to judge how alike two colors look. */
function lab(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const f = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  const x = f((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047);
  const y = f(r * 0.2126 + g * 0.7152 + b * 0.0722);
  const z = f((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** Below this distance a body would melt into its backdrop. */
const TOO_ALIKE = 40;

/**
 * True if the body and backdrop look too much alike. The body then gets a
 * thicker outline; the player's choice is never changed for them.
 */
export function tooAlike(color: number, backdrop: number): boolean {
  const body = COLORS[color]?.body;
  const back = BACKDROPS[backdrop];
  if (!body || !back) return false;
  const [a, b] = [lab(body), lab(back)];
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < TOO_ALIKE;
}

const HEAD =
  "M50 22 C44 11 18 10 15 37 C13 60 25 74 38 83 Q50 90 62 83 C75 74 87 60 85 37 C82 10 56 11 50 22 Z";

/** `back` is drawn behind the head. */
const HAIR: readonly { back?: ReactNode; front?: ReactNode }[] = [
  {
    // Quiff
    front: (
      <path
        d="M15 38 C13 20 24 13 33 15 C36 4 58 -1 74 6 C70 8 70 11 72 12 C83 14 87 25 85 38 C78 34 76 29 74 25 C58 30 34 30 25 25 C23 30 20 35 15 38 Z"
        fill="#5b2333"
        {...inked}
      />
    ),
  },
  {
    // Long, with a middle part
    back: (
      <path
        d="M50 8 C22 4 8 22 9 48 C10 70 6 84 10 96 L34 96 L34 60 L66 60 L66 96 L90 96 C94 84 90 70 91 48 C92 22 78 4 50 8 Z"
        fill="#e8622c"
        {...inked}
      />
    ),
    front: (
      <path
        d="M50 12 C28 6 13 20 14 46 C28 42 44 32 50 16 C56 32 72 42 86 46 C87 20 72 6 50 12 Z"
        fill="#e8622c"
        {...inked}
      />
    ),
  },
  {
    // Curls
    back: (
      <path
        d="M50 4 C42 -3 28 1 27 10 C15 8 8 18 12 27 C3 32 3 45 11 49 C7 57 12 65 20 64 L80 64 C88 65 93 57 89 49 C97 45 97 32 88 27 C92 18 85 8 73 10 C72 1 58 -3 50 4 Z"
        fill="#2e1a4a"
        {...inked}
      />
    ),
    front: (
      <path
        d="M17 38 C11 30 18 21 26 24 C27 14 41 13 45 21 C50 13 63 14 65 22 C73 15 85 22 82 31 C87 33 86 38 83 40 C77 39 74 35 73 31 C66 35 58 33 56 29 C51 34 43 33 41 29 C35 34 29 32 28 31 C26 36 22 39 17 38 Z"
        fill="#2e1a4a"
        {...inked}
      />
    ),
  },
  {
    // Side part: short and neat, combed over from a parting on the left
    front: (
      <>
        <path
          d="M34 14 C24 12 15 21 15 37 C19 32 24 29 30 28 C31 23 32 18 34 14 Z"
          fill="#3a2618"
          {...inked}
        />
        <path
          d="M38 13 C47 4 70 3 80 12 C87 18 87 29 85 37 C81 32 77 29 72 28 C63 30 50 30 37 27 C36 22 36 17 38 13 Z"
          fill="#3a2618"
          {...inked}
        />
        <path d="M45 12 C56 7 69 8 77 15 M44 19 C55 15 67 16 78 23" fill="none" stroke="#6b4a32" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  {
    // Top bun
    back: <circle cx="50" cy="9" r="11" fill="#d81b60" {...inked} />,
    front: (
      <path
        d="M14 41 C11 14 36 5 50 16 C64 5 89 14 86 41 C80 30 66 23 50 25 C34 23 20 30 14 41 Z"
        fill="#d81b60"
        {...inked}
      />
    ),
  },
  {
    // Bald, with a shine
    front: (
      <path
        d="M27 21 Q35 14 44 18"
        fill="none"
        stroke="#fff"
        strokeOpacity=".6"
        strokeWidth="4"
        strokeLinecap="round"
      />
    ),
  },
  {
    // Cap, its peak to the side the eyes look
    front: (
      <>
        <path
          d="M15 36 C12 13 31 5 50 7 C69 5 88 13 85 36 C70 29 30 29 15 36 Z"
          fill="#2c8fc4"
          {...inked}
        />
        <path
          d="M48 31 C64 26 85 25 98 29 C95 35 76 36 50 35 Z"
          fill="#1f5f8c"
          {...inked}
        />
        <path d="M50 8 L50 30 M33 11 C30 18 30 25 31 31" fill="none" {...inked} strokeWidth="2.5" />
        <circle cx="50" cy="7" r="3.5" fill="#1f5f8c" {...inked} strokeWidth="2.5" />
      </>
    ),
  },
  {
    // Mullet: short on top, long at the back
    back: (
      <path
        d="M20 30 C13 50 11 72 15 93 L33 93 C30 82 29 70 31 60 L69 60 C71 70 70 82 67 93 L85 93 C89 72 87 50 80 30 Z"
        fill="#e9b949"
        {...inked}
      />
    ),
    front: (
      <path
        d="M15 37 C13 15 32 7 50 13 C68 7 87 15 85 37 C80 31 74 29 69 30 L65 23 L59 30 L50 22 L41 30 L35 23 L31 30 C26 29 20 31 15 37 Z"
        fill="#e9b949"
        {...inked}
      />
    ),
  },
  {
    // Afro
    back: (
      <path
        d="M50 -3 C40 -6 30 -2 26 2 C16 0 6 8 6 18 C-2 24 -1 38 5 44 C2 54 9 63 18 63 L82 63 C91 63 98 54 95 44 C101 38 102 24 94 18 C94 8 84 0 74 2 C70 -2 60 -6 50 -3 Z"
        fill="#4a2c1d"
        {...inked}
      />
    ),
    front: (
      <path
        d="M15 38 C13 22 29 15 50 21 C71 15 87 22 85 38 C78 31 66 27 50 29 C34 27 22 31 15 38 Z"
        fill="#4a2c1d"
        {...inked}
      />
    ),
  },
  {
    // Ponytail: pulled back smooth, tied high, swinging out behind
    back: (
      <>
        <path
          d="M74 13 C90 9 100 22 96 40 C93 53 96 64 90 75 C85 66 83 56 85 45 C86 35 83 26 76 22 Z"
          fill="#7a3e9d"
          {...inked}
        />
        <rect x="78" y="10" width="8" height="10" rx="2.5" fill="#ffc23d" {...inked} strokeWidth="2.5" transform="rotate(-35 82 15)" />
      </>
    ),
    front: (
      <>
        <path
          d="M15 38 C12 15 33 5 50 12 C67 5 88 15 85 38 C80 31 73 27 64 27 C58 27 54 25 50 22 C46 25 42 27 36 27 C27 27 20 31 15 38 Z"
          fill="#7a3e9d"
          {...inked}
        />
        <path d="M24 22 C32 15 42 13 49 15 M60 14 C68 13 76 16 81 22" fill="none" stroke="#a46bc4" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
];

const EYES: readonly ReactNode[] = [
  // Side-eye
  <>
    {[35, 65].map((x) => (
      <g key={x}>
        <ellipse cx={x} cy="48" rx="10.5" ry="10" fill="#fff" {...inked} />
        <circle cx={x + 4.5} cy="50" r="4.6" fill={INK} />
        <path
          d={`M${x - 11} 45 Q${x} 42 ${x + 11} 45 Q${x} 32 ${x - 11} 45 Z`}
          fill="var(--lid)"
          {...inked}
        />
      </g>
    ))}
  </>,
  // Sunglasses
  <>
    <path
      d="M18 42 L82 42 L80 49 C79 61 57 62 54 49 L46 49 C43 62 21 61 20 49 Z"
      fill={INK}
      {...inked}
    />
    <path d="M27 46 L33 46 L27 54 Z M61 46 L67 46 L61 54 Z" fill="#fbf1f4" />
  </>,
  // Wink, with lashes
  <>
    <path
      d="M25 51 Q35 42 46 51 M25 51 L18 50 M28 47 L22 43"
      fill="none"
      {...inked}
    />
    <ellipse cx="65" cy="48" rx="10.5" ry="11" fill="#fff" {...inked} />
    <circle cx="61" cy="49" r="5" fill={INK} />
    <path d="M74 41 L80 36 M70 38 L74 32" fill="none" {...inked} />
  </>,
  // Round glasses
  <>
    {[34, 66].map((x) => (
      <g key={x}>
        <circle
          cx={x}
          cy="48"
          r="12"
          fill="#fff"
          {...inked}
          strokeWidth="4.5"
        />
        <circle cx={x} cy="49" r="4.6" fill={INK} />
      </g>
    ))}
    <path
      d="M46 47 Q50 44 54 47 M22 46 L15 43 M78 46 L85 43"
      fill="none"
      {...inked}
    />
  </>,
  // Heart eyes
  <>
    {[34, 66].map((x) => (
      <path
        key={x}
        transform={`translate(${x} 48) scale(0.5)`}
        d="M0 13 C-17 3 -16 -13 -7 -13 C-3 -13 0 -10 0 -7 C0 -10 3 -13 7 -13 C16 -13 17 3 0 13 Z"
        fill="#d6224f"
        {...inked}
        strokeWidth="6"
      />
    ))}
  </>,
  // A pirate's eye patch, and one eye looking sideways
  <>
    <path d="M27 43 L14 34 M43 42 L86 29" fill="none" {...inked} strokeWidth="3" />
    <path
      d="M23 42 C27 38 43 38 47 42 L45 54 C43 61 27 61 25 54 Z"
      fill={INK}
      {...inked}
    />
    <ellipse cx="65" cy="48" rx="10.5" ry="10" fill="#fff" {...inked} />
    <circle cx="69.5" cy="50" r="4.6" fill={INK} />
    <path d="M54 45 Q65 42 76 45 Q65 32 54 45 Z" fill="var(--lid)" {...inked} />
  </>,
  // Big, shining eyes
  <>
    {[35, 65].map((x) => (
      <g key={x}>
        <circle cx={x} cy="48" r="11" fill="#fff" {...inked} />
        <circle cx={x + 1} cy="49.500" r="6.8" fill={INK} />
        <circle cx={x + 3.6} cy="46" r="2.4" fill="#fff" />
      </g>
    ))}
  </>,
];

const MOUTHS: readonly ReactNode[] = [
  // Smirk
  <path d="M40 70 Q54 76 62 66 M59 62.500 L66 67" fill="none" {...inked} />,
  // Big grin
  <>
    <path
      d="M36 64 L64 64 C64 76 57 80 50 80 C43 80 36 76 36 64 Z"
      fill="#7d1532"
      {...inked}
    />
    <path d="M38 65.5 L62 65.5 L61 70 L39 70 Z" fill="#fff" />
  </>,
  // Painted lips
  <path
    d="M39 70 C43 64 47 64 50 67 C53 64 57 64 61 70 C56 78 44 78 39 70 Z M39 70 L61 70"
    fill="#d6224f"
    {...inked}
    strokeWidth="3"
  />,
  // Oh!
  <ellipse cx="50" cy="71" rx="6.5" ry="8" fill="#7d1532" {...inked} />,
  // Tongue out
  <>
    <path
      d="M44 70 C43 82 57 82 56 70 Z"
      fill="#ff8fa3"
      {...inked}
      strokeWidth="3"
    />
    <path d="M36 66 Q50 76 64 66" fill="none" {...inked} />
  </>,
  // Pout
  <path d="M40 75 Q50 64 60 75" fill="none" {...inked} />,
  // Nervous wobble
  <path d="M36 71 L41 67 L46 71 L51 67 L56 71 L61 67 L64 69" fill="none" {...inked} strokeWidth="3" />,
];

/**
 * Face details, each drawn inside the face with a margin from its edge, below
 * every kind of eyes and clear of the hair. `skin` is drawn before the eyes;
 * `under` goes behind the mouth, `over` in front of it. Skin details keep clear
 * of every mouth too: a cheek has only a little room, between the glasses, the
 * mouth and the face's edge. The style page checks all of this pixel by pixel.
 */
const DETAILS: readonly { skin?: ReactNode; under?: ReactNode; over?: ReactNode }[] = [
  // None
  {},
  {
    // Stubble
    under: (
      <path
        d="M24.2 64 L30 63.2 L37 63 L43 61.6 L50 60.8 L57 61.6 L63 63 L70 63.2 L75.8 64 L74.8 65.5 L73.8 67 L72.7 68.5 L71.4 70 L70.1 71.5 L68.7 73 L67 74.5 L65.3 76 L63.5 77.5 L61.5 79 L59.3 80.5 L55.9 82 L50 83 L44.1 82 L40.7 80.5 L38.5 79 L36.5 77.5 L34.6 76 L33 74.5 L31.4 73 L29.9 71.5 L28.6 70 L27.4 68.5 L26.2 67 L25.1 65.5 Z"
        fill={INK}
        fillOpacity=".28"
      />
    ),
  },
  {
    // Full beard
    under: (
      <path
        d="M26.6 65.5 L31.5 64.6 L38 63.8 L44 62.4 L50 61.8 L56 62.4 L62 63.8 L68.5 64.6 L73.4 65.5 L71.9 67 L70.8 68.5 L69.5 70 L68 71.5 L66.5 73 L64.8 74.5 L63 76 L61 77.5 L58.9 79 L55.6 80.5 L50 81.5 L44.4 80.5 L41.1 79 L39 77.5 L37 76 L35.2 74.5 L33.5 73 L32 71.5 L30.6 70 L29.2 68.5 L28.1 67 Z"
        fill="#5b2333"
        {...inked}
        strokeWidth="2"
      />
    ),
  },
  {
    // Moustache
    over: (
      <path
        d="M50 61.5 C47 60 43.5 61 41 64.5 C39.5 66.3 37.5 67 35.5 66.5 C38.5 69.5 46 69 50 65.5 C54 69 61.5 69.5 64.5 66.5 C62.5 67 60.5 66.3 59 64.5 C56.5 61 53 60 50 61.5 Z"
        fill="#5b2333"
        {...inked}
        strokeWidth="3"
      />
    ),
  },
  {
    // Blush
    skin: (
      <>
        <ellipse cx="28.9" cy="65.8" rx="3" ry="2.1" fill="#ff4f8b" fillOpacity=".6" />
        <ellipse cx="71.1" cy="65.8" rx="3" ry="2.1" fill="#ff4f8b" fillOpacity=".6" />
      </>
    ),
  },
  {
    // Freckles
    skin: (
      <g fill="#8c3b2a" fillOpacity=".7">
        {[
          [26.6, 64.3],
          [30.6, 63.9],
          [28.6, 67.2],
          [69.8, 64],
          [73.6, 64.4],
          [71.6, 67.3],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.15" />
        ))}
      </g>
    ),
  },
  {
    // A small heart tattoo on the cheek
    skin: (
      <path
        transform="translate(29 66.5) scale(0.2)"
        d="M0 13 C-17 3 -16 -13 -7 -13 C-3 -13 0 -10 0 -7 C0 -10 3 -13 7 -13 C16 -13 17 3 0 13 Z"
        fill="#d6224f"
        stroke={INK}
        strokeWidth="5"
        strokeLinejoin="round"
      />
    ),
  },
  {
    // A small star tattoo by the eye
    skin: (
      <path
        transform="translate(70.6 66) scale(0.52)"
        d="M0 -5 L1.5 -1.6 L5 -1.5 L2.3 0.8 L3.1 4.3 L0 2.4 L-3.1 4.3 L-2.3 0.8 L-5 -1.5 L-1.5 -1.6 Z"
        fill="#2a3f9a"
        stroke={INK}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    ),
  },
  {
    // A beauty mark
    skin: <circle cx="31.3" cy="70.6" r="1.3" fill={INK} />,
  },
];

/** The parts on their own, for the style page's check that they never clash. */
export const AVATAR_PARTS = { head: HEAD, hair: HAIR, eyes: EYES, mouths: MOUTHS, details: DETAILS };

/** What each option is called, for the avatar builder and screen readers. */
export const AVATAR_CHOICES: Record<keyof AvatarChoice, readonly string[]> = {
  color: [
    "peach",
    "yellow",
    "lime",
    "mint",
    "sky",
    "periwinkle",
    "lilac",
    "pink",
    "brown",
    "cream",
  ],
  backdrop: ["teal", "magenta", "plum", "amber", "forest", "cobalt", "mustard", "rose"],
  hair: [
    "quiff",
    "long",
    "curls",
    "side part",
    "top bun",
    "bald",
    "cap",
    "mullet",
    "afro",
    "ponytail",
  ],
  eyes: [
    "side-eye",
    "sunglasses",
    "wink",
    "round glasses",
    "heart eyes",
    "eye patch",
    "big eyes",
  ],
  mouth: ["smirk", "big grin", "painted lips", "oh!", "tongue out", "pout", "nervous"],
  details: [
    "none",
    "stubble",
    "full beard",
    "moustache",
    "blush",
    "freckles",
    "heart tattoo",
    "star tattoo",
    "beauty mark",
  ],
};

/** How many of each option are drawn: always all of AVATAR_OPTIONS. */
export const DRAWN: Record<keyof AvatarChoice, number> = {
  color: COLORS.length,
  backdrop: BACKDROPS.length,
  hair: HAIR.length,
  eyes: EYES.length,
  mouth: MOUTHS.length,
  details: DETAILS.length,
};

/**
 * The backdrop each body color had before backdrops were chosen on their own.
 * Sample people keep it, so the home screen and How to play look as before.
 */
export const FIRST_BACKDROP: readonly number[] = [0, 1, 2, 7, 3, 6, 4, 5, 6, 7];

/** A sample person's look, on the backdrop their color always had. */
export const look = (
  color: number,
  hair: number,
  eyes: number,
  mouth: number,
  details = 0,
  backdrop = FIRST_BACKDROP[color] ?? 0,
): AvatarChoice => ({ color, backdrop, hair, eyes, mouth, details });

/** Fills the width it is given, and stays readable at 40 px. */
export function Avatar({
  look,
  className,
}: {
  look: AvatarChoice;
  className?: string;
}) {
  const { body, shaded } = COLORS[look.color] ?? COLORS[0]!;
  const backdrop = BACKDROPS[look.backdrop] ?? BACKDROPS[0]!;
  const hair = HAIR[look.hair];
  const details = DETAILS[look.details];
  // A body close to its backdrop's color gets a heavier outline to stand out.
  const outline = tooAlike(look.color, look.backdrop) ? 6 : inked.strokeWidth;
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      style={{ "--lid": shaded } as CSSProperties}
      data-outline={outline > inked.strokeWidth ? "thick" : undefined}
      aria-hidden
    >
      <rect width="100" height="100" fill={backdrop} />
      {/* The folds of the booth's curtain */}
      <path
        d="M12 0V100 M37 0V100 M62 0V100 M87 0V100"
        stroke={INK}
        strokeOpacity=".14"
        strokeWidth="11"
      />
      {hair?.back}
      <path
        d="M20 104 C21 86 36 80 50 80 C64 80 79 86 80 104 Z"
        fill="#4b2058"
        {...inked}
      />
      <path d={HEAD} fill={body} />
      <path
        d="M79 22 C84 48 74 72 50 87 Q57 86.500 62 83 C75 74 87 60 85 37 C84 30 82 25 79 22 Z"
        fill={shaded}
      />
      <path d={HEAD} fill="none" {...inked} strokeWidth={outline} />
      {details?.skin}
      {EYES[look.eyes]}
      {details?.under}
      {MOUTHS[look.mouth]}
      {details?.over}
      {hair?.front}
    </svg>
  );
}
