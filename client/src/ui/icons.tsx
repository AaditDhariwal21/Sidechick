import type { Role } from "@sidechick/shared";

interface IconProps {
  className?: string;
}

export function LockIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        d="M7.5 11V7.5a4.5 4.5 0 0 1 9 0V11"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
      />
      <rect
        x="4"
        y="10.5"
        width="16"
        height="11.5"
        rx="2.5"
        fill="currentColor"
      />
    </svg>
  );
}

/** The heart every role icon is built on, filling the same space as the padlock's. */
const HEART =
  "M24 43 C8 33 5 25 9 20 C13 15 20 16 24 21 C28 16 35 15 39 20 C43 25 40 33 24 43 Z";
/** A bigger heart, for the chick, whose heart is its whole body. */
const BIG_HEART =
  "M24 44 C7 33 2 23 6.5 15.5 C10.5 9 19 9 24 15.5 C29 9 37.5 9 41.5 15.5 C46 23 41 33 24 44 Z";

/**
 * The role icons: paper on the velvet badge, with velvet cut into it, all the
 * same size and weight.
 */
const DRAWINGS = {
  // Committed: a heart-shaped padlock
  padlock: (
    <>
      <path
        d="M15 22 V15 a9 9 0 0 1 18 0 V22"
        fill="none"
        strokeWidth="5"
        className="stroke-paper"
      />
      <path d={HEART} className="fill-paper" />
      <path
        d="M24 26 a3.5 3.5 0 0 1 2 6.4 V36 h-4 v-3.6 A3.5 3.5 0 0 1 24 26 Z"
        className="fill-velvet"
      />
    </>
  ),
  // Sidechick: a heart-shaped chick in sunglasses
  chick: (
    <>
      <path
        d="M24 15 L22 6 M24 15 L27.5 6.5 M24 15 L18 9"
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        className="stroke-paper"
      />
      <path d={BIG_HEART} className="fill-paper" />
      <path
        d="M8.5 20 H39.5 V22.5 H35.5 C35.5 28 26.5 28 26.5 22.5 H21.5 C21.5 28 12.5 28 12.5 22.5 H8.5 Z"
        className="fill-velvet"
      />
      <path d="M18.5 30.5 H29.5 L24 37.5 Z" className="fill-velvet" />
    </>
  ),
  // Heartbreaker: a heart cracked by a hammer
  hammer: (
    <>
      <path
        d="M23 47 C6 36 1 26 5.5 18.5 C9.5 12 18 12 23 18.5 C28 12 36.5 12 40.5 18.5 C45 26 40 36 23 47 Z"
        className="fill-paper"
      />
      <path
        d="M23 19 L19 27 L26 31.5 L21.5 39.5"
        fill="none"
        strokeWidth="3.4"
        strokeLinejoin="round"
        strokeLinecap="round"
        className="stroke-velvet"
      />
      <g transform="rotate(-20 23 17)">
        <rect
          x="15.5"
          y="-1"
          width="15"
          height="18"
          rx="2.5"
          strokeWidth="2.5"
          className="fill-paper stroke-velvet"
        />
        <path
          d="M29.5 8 H42.5"
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          className="stroke-paper"
        />
      </g>
    </>
  ),
} as const;

/** The drawing each role uses. */
const ROLE_DRAWINGS: Record<Role, keyof typeof DRAWINGS> = {
  committed: "padlock",
  sidechick: "chick",
  heartbreaker: "hammer",
};

/**
 * One icon per role, all drawn the same size, color and weight. Only the phone's
 * own role is ever drawn, and the game header blurs it.
 */
export function RoleIcon({ role, className }: IconProps & { role: Role }) {
  return (
    <svg
      viewBox="0 0 48 48"
      data-role-icon={role}
      className={className}
      aria-hidden
    >
      {DRAWINGS[ROLE_DRAWINGS[role]]}
    </svg>
  );
}

/** The heart that covers the role icon in the header: the same for every role. */
export function HeartIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path d={BIG_HEART} className="fill-paper" />
    </svg>
  );
}

/** Your Notes: a page with two tagged lines. */
export function NotesIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        d="M5 3.5 H19 V15 L13.5 20.5 H5 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M9 8.5 H15 M9 13 H12"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Accepted, or yes: a heavy tick. */
export function TickIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        d="M4.5 12.5 L9.5 17.5 L19.5 6.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Rejected, or no: a heavy cross. */
export function CrossIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        d="M6 6 L18 18 M18 6 L6 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
