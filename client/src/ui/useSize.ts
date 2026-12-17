import { useLayoutEffect, useState, type RefObject } from "react";

/** The size of the element's content, inside its padding, in CSS pixels. Kept up to date. */
export function useSize(ref: RefObject<HTMLElement | null>): {
  width: number;
  height: number;
} {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const style = getComputedStyle(element);
      const across =
        parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) || 0;
      const down =
        parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) || 0;
      const width = element.clientWidth - across;
      const height = element.clientHeight - down;
      setSize((old) =>
        old.width === width && old.height === height ? old : { width, height },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}
