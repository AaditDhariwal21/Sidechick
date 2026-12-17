import type { Avatar as AvatarChoice } from "@sidechick/shared";
import type { CSSProperties, ReactNode } from "react";
import { INK, inked } from "./ink";

// Everyone has a heart-shaped head and is always glancing at someone.
// Drawn on a 100 x 100 square in flat color with thick ink, like the cards.
// Every part has the options in AVATAR_OPTIONS, and any of them go together.

/** Body color, its shaded side, and the backdrop that makes it stand out. */
const COLORS: readonly { body: string; shaded: string; backdrop: string }[] = [
  { body: "#ff9e7a", shaded: "#e0704f", backdrop: "#1f6f78" },
  { body: "#ffd84d", shaded: "#e0a91f", backdrop: "#b8336a" },
  { body: "#9be564", shaded: "#63b83a", backdrop: "#7a3e9d" },
  { body: "#45d6a5", shaded: "#1fa37a", backdrop: "#e2574c" },
  { body: "#5cc2f2", shaded: "#2c8fc4", backdrop: "#f0a830" },
  { body: "#7f93ff", shaded: "#5366d6", backdrop: "#f4c9a0" },
  { body: "#c39bff", shaded: "#9468dd", backdrop: "#2f7f5f" },
  { body: "#ff8fc7", shaded: "#dd5f9f", backdrop: "#3a4fa3" },
  { body: "#b97a4b", shaded: "#8c5530", backdrop: "#f2d16b" },
  { body: "#f1e6da", shaded: "#cbb8a8", backdrop: "#d1495b" },
];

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
    // Buzz cut
    front: (
      <path
        d="M15 37 C17 9 44 9 50 21 C56 9 83 9 85 37 C79 30 71 27 63 29 C57 30 54 32 50 32 C46 32 43 30 37 29 C29 27 21 30 15 37 Z"
        fill="#3a2618"
        {...inked}
      />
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
];

/** `under` is drawn behind the mouth, `over` in front of it. */
const FACIAL_HAIR: readonly { under?: ReactNode; over?: ReactNode }[] = [
  // None
  {},
  {
    // Moustache
    over: (
      <path
        d="M50 61 C45 55 35 57 28 65 C36 69 46 68 50 64 C54 68 64 69 72 65 C65 57 55 55 50 61 Z"
        fill="#5b2333"
        {...inked}
        strokeWidth="3"
      />
    ),
  },
  {
    // Full beard
    under: (
      <path
        d="M17 50 C18 74 33 93 50 94 C67 93 82 74 83 50 C78 59 71 63 63 62 C57 61 54 59 50 59 C46 59 43 61 37 62 C29 63 22 59 17 50 Z"
        fill="#5b2333"
        {...inked}
      />
    ),
  },
  {
    // Goatee
    under: (
      <path
        d="M39 76 C39 88 45 94 50 94 C55 94 61 88 61 76 C56 80 44 80 39 76 Z"
        fill="#5b2333"
        {...inked}
        strokeWidth="3"
      />
    ),
  },
  {
    // Stubble
    under: (
      <path
        d="M19 54 C21 74 34 89 50 89 C66 89 79 74 81 54 C74 62 64 64 50 63 C36 64 26 62 19 54 Z"
        fill={INK}
        fillOpacity=".28"
      />
    ),
  },
];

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
  hair: ["quiff", "long", "curls", "buzz cut", "top bun"],
  eyes: ["side-eye", "sunglasses", "wink", "round glasses", "heart eyes"],
  mouth: ["smirk", "big grin", "painted lips", "oh!", "tongue out"],
  facialHair: ["none", "moustache", "full beard", "goatee", "stubble"],
};

/** How many of each option are drawn: always all of AVATAR_OPTIONS. */
export const DRAWN: Record<keyof AvatarChoice, number> = {
  color: COLORS.length,
  hair: HAIR.length,
  eyes: EYES.length,
  mouth: MOUTHS.length,
  facialHair: FACIAL_HAIR.length,
};

/** Fills the width it is given, and stays readable at 40 px. */
export function Avatar({
  look,
  className,
}: {
  look: AvatarChoice;
  className?: string;
}) {
  const { body, shaded, backdrop } = COLORS[look.color] ?? COLORS[0]!;
  const hair = HAIR[look.hair];
  const facialHair = FACIAL_HAIR[look.facialHair];
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      style={{ "--lid": shaded } as CSSProperties}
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
      <path d={HEAD} fill="none" {...inked} />
      {EYES[look.eyes]}
      {facialHair?.under}
      {MOUTHS[look.mouth]}
      {facialHair?.over}
      {hair?.front}
    </svg>
  );
}
