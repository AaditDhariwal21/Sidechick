import type { Avatar, Role } from "@sidechick/shared";
import type { ReactNode, Ref } from "react";
import { HeartIcon, RoleIcon } from "./icons";
import { Photo } from "./Photo";
import { Pin } from "./Thread";
import { Timer } from "./Timer";

interface GameHeaderProps {
  round: number;
  /** What to do now, such as "Send your cards". */
  prompt: string;
  /** Draws the eye: the prompt has just changed because of something you did. */
  urgent?: boolean;
  seconds: number;
  of: number;
  /** Send and accept: the timer hurries in its last seconds. */
  hurry?: boolean;
  /** "Round N", for the round intro to fly to. */
  titleRef?: Ref<HTMLParagraphElement>;
  /** Hidden while the round intro's own "Round N" is on its way here. */
  titleHidden?: boolean;
  /** Your own role. Only its icon differs between players. */
  role: Role;
  onRole?(): void;
  /** Your own small photo beside the prompt, with the pin your threads start from. */
  you?: { avatar: Avatar };
  /** The pin on your photo, for the threads to find. */
  pinRef?: Ref<SVGSVGElement>;
  /** The game menu's button, beside the role icon. The same for everyone. */
  menu?: ReactNode;
  /** The button for Your Notes, at the end of the prompt's row. The same for everyone. */
  notes?: ReactNode;
}

/**
 * The same for every player except for the role icon, which is always blurred
 * past recognising, under a soft heart that is the same for every role. The badge
 * is plainly there to tap; the panel it opens says what it is.
 */
export function GameHeader({
  round,
  prompt,
  urgent,
  seconds,
  of,
  hurry,
  titleRef,
  titleHidden,
  role,
  onRole,
  you,
  pinRef,
  menu,
  notes,
}: GameHeaderProps) {
  return (
    // Sized by the space the header has, not by the window: see useSize.
    // Above the threads, so they start under your pin.
    <div className="relative z-10 @container">
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-2">
        <p
          ref={titleRef}
          className={`justify-self-start font-display text-title whitespace-nowrap @4xl:text-[2.25rem] ${titleHidden ? "invisible" : ""}`}
        >
          Round {round}
        </p>
        <Timer
          seconds={seconds}
          of={of}
          hurry={hurry}
          className="w-24 @xl:w-28 @4xl:w-36"
        />
        <div className="flex items-center justify-self-end gap-1.5 @4xl:gap-3">
          {menu}
          <button
            type="button"
            aria-label="Your role"
            onClick={onRole}
            className="grid size-13 place-items-center overflow-clip @4xl:size-16 rounded-full border-2 border-velvet-light bg-velvet hover:bg-velvet-light active:translate-y-0.5"
          >
            {/* Blur alone cannot do both jobs: while there is still an icon to
                see, its outline still tells the roles apart. So the blur goes
                all the way, and the heart gives the badge its shape. */}
            <span aria-hidden className="relative">
              <span data-role-blur className="block opacity-40 blur-[6px] @4xl:blur-[8px]">
                <RoleIcon role={role} className="w-8 @4xl:w-10" />
              </span>
              <span
                data-role-cover
                className="absolute inset-0 opacity-85 blur-[1.5px] @4xl:blur-[2px]"
              >
                <HeartIcon className="w-full" />
              </span>
            </span>
          </button>
        </div>
        {/* A fixed height, so the screen below does not move when the prompt
            changes, and a fixed width, so your photo does not either. */}
        <div className="relative col-span-3 flex h-10 items-center justify-center gap-2.5 @4xl:h-12">
          {you && (
            <span aria-hidden className="relative w-[30px] shrink-0 @4xl:w-9">
              <Photo name="" avatar={you.avatar} tilt={-4} />
              <svg
                ref={pinRef}
                viewBox="-5 -5 10 10"
                className="absolute bottom-0 left-1/2 size-2.5 -translate-x-1/2 translate-y-1/3 overflow-visible"
              >
                <Pin x={0} y={0} scale={0.62} />
              </svg>
            </span>
          )}
          <p
            aria-live="polite"
            className={`truncate font-bold ${you ? "w-44 @4xl:w-64" : "text-center"} ${urgent ? "text-lead text-marquee @4xl:text-title" : "text-caption text-mist @4xl:text-lead"}`}
          >
            {prompt}
          </p>
          {notes && <div className="absolute inset-y-0 right-0 flex items-end">{notes}</div>}
        </div>
      </header>
    </div>
  );
}
