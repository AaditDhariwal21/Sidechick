import type { ReactNode } from "react";

/** A flyer lying on the table, one corner folded over. */
export function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="lay relative">
      <div
        className={`bg-velvet p-5 [clip-path:polygon(0_0,calc(100%-28px)_0,100%_28px,100%_100%,0_100%)] ${className}`}
      >
        {children}
      </div>
      <span
        aria-hidden
        className="absolute top-0 right-0 size-7 bg-velvet-light [clip-path:polygon(0_0,100%_100%,0_100%)]"
      />
    </div>
  );
}
