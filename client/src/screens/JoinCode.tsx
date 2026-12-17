import { ROOM_CONFIG } from "@sidechick/shared";
import { useId, useState, type FormEvent } from "react";
import { useSession } from "../state/context";
import { errorMessage, type ErrorCode } from "../state/messages";
import { BoothScreen } from "../ui/BoothScreen";
import { Button } from "../ui/Button";
import { Logo } from "../ui/Logo";

const LENGTH = ROOM_CONFIG.code.length;

/** The room code, checked with the server before choosing a name and look. */
export function JoinCode() {
  const session = useSession();
  const id = useId();
  const [code, setCode] = useState("");
  const [error, setError] = useState<ErrorCode | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(await session.checkCode(code));
    setBusy(false);
  };

  return (
    <BoothScreen
      title="Join a room"
      onBack={() => session.go({ screen: "home" })}
      stage={<Logo className="text-[min(18cqw,24cqh)] -rotate-3" />}
    >
      <form onSubmit={submit} noValidate>
        <label htmlFor={id} className="mb-2 block font-semibold">
          Room code
        </label>
        <div className="lay">
          <input
            id={id}
            value={code}
            onChange={(e) => {
              setCode(
                e.target.value
                  .replace(/[^a-z0-9]/gi, "")
                  .toUpperCase()
                  .slice(0, LENGTH),
              );
              setError(null);
            }}
            placeholder={"?".repeat(LENGTH)}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="characters"
            spellCheck={false}
            enterKeyHint="go"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : `${id}-hint`}
            className="block h-20 w-full rounded-print border-b-4 border-dotted border-paper-dark bg-paper text-center font-display text-[2.75rem] tracking-[0.35em] text-night uppercase indent-[0.35em] placeholder:text-night/25"
          />
        </div>
        {error ? (
          <p
            id={`${id}-error`}
            role="alert"
            className="relative -mt-1 ml-3 w-fit -rotate-1 bg-marquee px-3 py-1.5 text-caption font-bold text-night"
          >
            {errorMessage(error)}
          </p>
        ) : (
          <p id={`${id}-hint`} className="mt-2 text-caption text-mist">
            The host can see it at the top of their lobby.
          </p>
        )}
        <Button
          type="submit"
          disabled={busy || code.length !== LENGTH}
          className="mt-7"
        >
          {busy ? "Checking" : "Next"}
        </Button>
      </form>
    </BoothScreen>
  );
}
