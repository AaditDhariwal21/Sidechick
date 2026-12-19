import type { Avatar as AvatarChoice, PlayerId } from "@sidechick/shared";
import type { ReactNode } from "react";
import { Avatar } from "./Avatar";
import { METER } from "./layout";

interface PhotoProps {
  name: string;
  avatar: AvatarChoice;
  /** Lets a ThreadLayer tie threads to this print. */
  id?: PlayerId;
  /** Degrees. Prints lie a little crooked, but never more than a few. */
  tilt?: number;
  /** The lobby only. During a game the host's print looks like anyone else's. */
  host?: boolean;
  /** Your meter with them, inside their print so it is clearly theirs. */
  meter?: ReactNode;
  /** A small mark in the bottom corner of the picture, clear of face and name. */
  mark?: ReactNode;
  className?: string;
}

/**
 * A player, everywhere in the game: a photo-booth print with their name on the
 * border. It fills the width it is given and scales everything with it.
 */
export function Photo({
  name,
  avatar,
  id,
  tilt = 0,
  host,
  meter,
  mark,
  className = "",
}: PhotoProps) {
  // Long names get smaller type, so all 12 characters fit on the border, but
  // never below 12 px.
  const nameSize = `max(12px, ${Math.min(17, 166 / Math.max([...name].length, 1))}cqi)`;
  return (
    <figure
      data-tie={id}
      style={{ rotate: `${tilt}deg` }}
      className={`@container relative lay ${className}`}
    >
      <div className="rounded-print bg-paper px-[6cqi] pt-[6cqi]">
        <Avatar look={avatar} className="block w-full" />
        <figcaption
          style={{ fontSize: nameSize }}
          className="-mx-[4cqi] flex h-[25cqi] items-center justify-center font-bold tracking-[-0.01em] text-night"
        >
          <span className="truncate">{name}</span>
        </figcaption>
        {meter && (
          // Under the name, inside the frame.
          <div
            data-photo-meter
            style={{ height: METER }}
            className="-mt-[3cqi] pb-[6px] text-night"
          >
            {meter}
          </div>
        )}
      </div>
      {mark}
      {host && (
        <span className="absolute -top-[5cqi] -right-[5cqi] rotate-6 bg-marquee px-[5cqi] py-[1cqi] font-display text-[14cqi] leading-tight text-night">
          Host
        </span>
      )}
    </figure>
  );
}
