"use client";

import { useLayoutEffect, useRef, type ComponentProps } from "react";
import { animate, inView } from "motion";

type Props = ComponentProps<"div"> & {
  delay?: number;
  y?: number;
  rotate?: number;
};

/**
 * Fades + slides children in when they scroll into view.
 *
 * The content is visible in the page as sent from the server, so text on the first screen shows straight away
 * (it doesn't wait for the site's scripts, and it still shows if they fail). Only blocks that start below the
 * fold are hidden, after the page loads, and then revealed as the visitor scrolls to them. Visitors who ask
 * their device for less motion get no animation at all.
 */
export function Reveal({ delay = 0, y = 40, rotate = 0, children, ...rest }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return; // already on screen: leave it as it is

    el.style.opacity = "0";
    el.style.transform = `translateY(${y}px) rotate(${rotate * 2}deg)`;
    const stop = inView(
      el,
      () => {
        animate(el, { opacity: 1, transform: `translateY(0px) rotate(${rotate}deg)` }, { type: "spring", stiffness: 120, damping: 16, delay });
        return undefined;
      },
      { margin: "0px 0px -80px 0px" },
    );
    return () => {
      stop();
      el.style.opacity = "";
      el.style.transform = rotate ? `rotate(${rotate}deg)` : "";
    };
  }, [delay, y, rotate]);

  return (
    <div ref={ref} {...rest} style={rotate ? { transform: `rotate(${rotate}deg)`, ...rest.style } : rest.style}>
      {children}
    </div>
  );
}
