import type { ReactNode } from "react";

/**
 * The curtain with something on show, and a form beside it. Phones put the
 * curtain on top; wide screens put it beside the form, so neither stretches.
 */
export function BoothScreen({
  title,
  onBack,
  backLabel = "Back",
  stage,
  children,
}: {
  title: string;
  onBack(): void;
  backLabel?: string;
  /** What stands on the curtain. */
  stage: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="booth safe-pad bg-night">
      <div className="booth-layout">
        <div className="booth-stage">
          <div aria-hidden className="curtain absolute inset-0 -z-10" />
          {stage}
        </div>
        <div className="booth-body">
          <div className="booth-form">
            <div className="mb-5 flex items-center gap-3">
              <button
                type="button"
                onClick={onBack}
                aria-label={backLabel}
                className="grid size-11 shrink-0 place-items-center rounded-full bg-velvet text-paper hover:bg-velvet-light active:translate-y-0.5"
              >
                <svg viewBox="0 0 24 24" aria-hidden className="w-5">
                  <path
                    d="M15 4 L7 12 L15 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              <h1 className="font-display text-title">{title}</h1>
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
