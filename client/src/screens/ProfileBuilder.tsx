import {
  AVATAR_OPTIONS,
  ROOM_CONFIG,
  type Avatar,
  type Profile,
} from "@sidechick/shared";
import { useState, type FormEvent } from "react";
import { useSession } from "../state/context";
import { errorMessage, type ErrorCode } from "../state/messages";
import { AVATAR_CHOICES } from "../ui/Avatar";
import { BoothScreen } from "../ui/BoothScreen";
import { Button } from "../ui/Button";
import { Photo } from "../ui/Photo";
import { TextInput } from "../ui/TextInput";

type Part = keyof Avatar;

const PARTS: [Part, string][] = [
  ["color", "Color"],
  ["backdrop", "Backdrop"],
  ["hair", "Hair"],
  ["eyes", "Eyes"],
  ["mouth", "Mouth"],
  ["details", "Face details"],
];

/** A new player starts with a random look, backdrop included. */
export function randomAvatar(random = Math.random): Avatar {
  const pick = (part: Part) => Math.floor(random() * AVATAR_OPTIONS[part]);
  return {
    color: pick("color"),
    backdrop: pick("backdrop"),
    hair: pick("hair"),
    eyes: pick("eyes"),
    mouth: pick("mouth"),
    details: pick("details"),
  };
}

/** Name and look, before the lobby. The host chooses theirs here too. */
export function ProfileBuilder({
  code,
  error: given,
}: {
  /** The room to join, or null to create one. */
  code: string | null;
  /** Why the last try failed, if it did. */
  error: string | null;
}) {
  const session = useSession();
  const [saved] = useState(() => session.savedProfile());
  const [avatar, setAvatar] = useState<Avatar>(
    () => saved?.avatar ?? randomAvatar(),
  );
  const [name, setName] = useState(saved?.name ?? "");
  const [nameError, setNameError] = useState<string | null>(given);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const step = (part: Part, by: 1 | -1) =>
    setAvatar((now) => ({
      ...now,
      [part]: (now[part] + by + AVATAR_OPTIONS[part]) % AVATAR_OPTIONS[part],
    }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const trimmed = name.trim();
    if (!trimmed)
      return setNameError("Pick a name first, so people know who you are.");
    const profile: Profile = { name: trimmed, avatar };
    setBusy(true);
    setError(null);
    const failed: ErrorCode | null = code
      ? await session.joinRoom(code, profile)
      : await session.createRoom(profile);
    setBusy(false);
    if (!failed) return;
    if (failed === "duplicate_name" || failed === "invalid_name")
      setNameError(errorMessage(failed, { name: trimmed }));
    else setError(errorMessage(failed));
  };

  return (
    <BoothScreen
      title={code ? `Join room ${code}` : "Create a room"}
      onBack={() => session.go(code ? { screen: "code" } : { screen: "home" })}
      stage={
        <Photo
          name={name.trim() || "You"}
          avatar={avatar}
          tilt={-3}
          className="w-[min(66cqw,72cqh,22rem)]"
        />
      }
    >
      <form onSubmit={submit} noValidate className="space-y-6">
        <fieldset>
          <legend className="sr-only">Your look</legend>
          <div className="grid grid-cols-2 gap-2.5">
            {PARTS.map(([part, label]) => (
              <Selector
                key={part}
                label={label}
                choice={AVATAR_CHOICES[part][avatar[part]] ?? ""}
                at={avatar[part]}
                of={AVATAR_OPTIONS[part]}
                onStep={(by) => step(part, by)}
              />
            ))}
          </div>
        </fieldset>
        <TextInput
          label="Your name"
          value={name}
          maxLength={ROOM_CONFIG.nameMaxLength}
          placeholder={`Up to ${ROOM_CONFIG.nameMaxLength} characters`}
          enterKeyHint="go"
          autoCapitalize="words"
          onChange={(e) => {
            setName(e.target.value);
            setNameError(null);
          }}
          error={nameError}
        />
        {error && (
          <p
            role="alert"
            className="-rotate-1 bg-marquee px-4 py-2.5 font-bold text-night"
          >
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? "One moment" : code ? "Join room" : "Create room"}
        </Button>
      </form>
    </BoothScreen>
  );
}

/** One part of the look, with arrows either side. */
function Selector({
  label,
  choice,
  at,
  of,
  onStep,
}: {
  label: string;
  choice: string;
  at: number;
  of: number;
  onStep(by: 1 | -1): void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex items-center justify-between gap-1 rounded-print bg-velvet p-1"
    >
      <Arrow
        label={`Previous ${label.toLowerCase()}`}
        onClick={() => onStep(-1)}
      />
      <p className="min-w-0 text-center leading-tight" aria-live="polite">
        <span className="block text-caption font-bold text-mist">{label}</span>
        <span className="block truncate font-bold">
          <span className="sr-only">{choice}, </span>
          <span aria-hidden>{at + 1}</span>
          <span aria-hidden className="text-mist">
            /{of}
          </span>
        </span>
      </p>
      <Arrow
        label={`Next ${label.toLowerCase()}`}
        onClick={() => onStep(1)}
        next
      />
    </div>
  );
}

function Arrow({
  label,
  onClick,
  next,
}: {
  label: string;
  onClick(): void;
  next?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-11 shrink-0 place-items-center rounded-print bg-velvet-light text-paper hover:brightness-110 active:translate-y-0.5"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden
        className={`w-4 ${next ? "" : "rotate-180"}`}
      >
        <path
          d="M8 4 L16 12 L8 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
