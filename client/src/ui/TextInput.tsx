import { useId, type ComponentProps } from "react";

interface TextInputProps extends ComponentProps<"input"> {
  label: string;
  /** What went wrong and what to do next. */
  error?: string | null;
}

/** A strip of paper to write on. An error is taped over its lower edge. */
export function TextInput({
  label,
  error,
  className = "",
  ...rest
}: TextInputProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block font-semibold">
        {label}
      </label>
      <div className="lay">
        <input
          autoComplete="off"
          {...rest}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="block h-14 w-full rounded-print border-b-4 border-dotted border-paper-dark bg-paper px-4 text-lead font-bold text-night placeholder:font-medium placeholder:text-night/60"
        />
      </div>
      {error && (
        <p
          id={errorId}
          role="alert"
          className="relative -mt-1 ml-3 w-fit -rotate-1 bg-marquee px-3 py-1.5 text-caption font-bold text-night"
        >
          {error}
        </p>
      )}
    </div>
  );
}
