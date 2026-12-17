import type { ReactNode } from "react";

/**
 * A screen that only says one thing: a heading, a few words and a button or
 * two, on a flyer in the middle of the room.
 */
export function Message({
  title,
  children,
  actions,
  picture,
}: {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  /** Something to look at above the flyer. */
  picture?: ReactNode;
}) {
  return (
    <section className="safe-pad grid h-full place-items-center overflow-y-auto [--pad-x:20px] [--pad-y:24px]">
      <div className="flex w-full max-w-md flex-col items-center gap-6 @container [@media(min-width:1500px)_and_(min-height:900px)]:[zoom:1.3]">
        {picture}
        <div className="w-full">
          <div className="lay relative">
            <div className="bg-velvet px-6 pt-6 pb-7 [clip-path:polygon(0_0,calc(100%-28px)_0,100%_28px,100%_100%,0_100%)]">
              <h1 className="font-display text-title">{title}</h1>
              {children && <div className="mt-3 text-lead">{children}</div>}
            </div>
            <span
              aria-hidden
              className="absolute top-0 right-0 size-7 bg-velvet-light [clip-path:polygon(0_0,100%_100%,0_100%)]"
            />
          </div>
        </div>
        {actions && <div className="w-full space-y-3">{actions}</div>}
      </div>
    </section>
  );
}
