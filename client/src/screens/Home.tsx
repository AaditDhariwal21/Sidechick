import type { Avatar } from "@sidechick/shared";
import { useGame, useSession } from "../state/context";
import { Button } from "../ui/Button";
import { Logo } from "../ui/Logo";
import { Photo } from "../ui/Photo";

const look = (
  color: number,
  hair: number,
  eyes: number,
  mouth: number,
  facialHair = 0,
): Avatar => ({ color, hair, eyes, mouth, facialHair });

/** A couple in the booth, and someone who has noticed. */
const BOOTH: { avatar: Avatar; tilt: number; className: string }[] = [
  { avatar: look(0, 2, 0, 0), tilt: -5, className: "w-[31%]" },
  { avatar: look(7, 1, 2, 2), tilt: -3, className: "ml-[3%] w-[37%]" },
  { avatar: look(3, 0, 1, 0), tilt: 5, className: "-ml-[6%] w-[37%]" },
];

export function Home() {
  const session = useSession();
  const notice = useGame((state) => state.notice);
  return (
    <div className="home safe-pad bg-night">
      <div className="home-layout">
        <div className="home-stage">
          <div aria-hidden className="curtain absolute inset-0 -z-10" />
          <Logo className="home-logo -rotate-3" />
          <div
            aria-hidden
            className="home-photos flex items-end justify-center"
          >
            {BOOTH.map((person, i) => (
              <Photo key={i} name="" {...person} />
            ))}
          </div>
        </div>
        <div className="home-actions space-y-3">
          {notice && (
            <p
              role="status"
              className="mb-4 -rotate-1 bg-marquee px-4 py-2.5 font-bold text-night"
            >
              {notice}
            </p>
          )}
          <Button onClick={() => session.go({ screen: "profile", code: null })}>
            Create room
          </Button>
          <Button
            look="secondary"
            onClick={() => session.go({ screen: "code" })}
          >
            Join room
          </Button>
          <Button
            look="secondary"
            onClick={() => session.go({ screen: "howTo" })}
          >
            How to play
          </Button>
        </div>
      </div>
    </div>
  );
}
