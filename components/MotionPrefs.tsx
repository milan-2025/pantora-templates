"use client";

import { MotionConfig } from "motion/react";

/**
 * Animations follow the visitor's "reduce motion" setting: movement is switched off,
 * gentle fades stay. (The CSS in globals.css does the same for CSS animations.)
 */
export function MotionPrefs({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
