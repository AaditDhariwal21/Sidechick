import type { ComponentProps } from "react";

interface ButtonProps extends ComponentProps<"button"> {
  /** primary: the one main action on a screen. secondary: everything else. */
  look?: "primary" | "secondary";
}

export function Button({
  look = "primary",
  className = "",
  children,
  ...rest
}: ButtonProps) {
  const shape = look === "primary" ? "btn-ticket" : "btn-band";
  return (
    <button type="button" {...rest} className={`btn ${shape} ${className}`}>
      <span className="btn-edge" />
      <span className="btn-face">{children}</span>
    </button>
  );
}
