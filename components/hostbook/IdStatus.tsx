"use client";
import { CheckCircle2, ScanLine } from "lucide-react";
import { sameName } from "@/lib/hostbook/quick";
import { cx } from "./ui";

/** How reading an ID is going, for this and the guest's own check-in form. */
export function IdStatus({ state, skip, idName, name }: { state: "" | "reading" | "read" | "unread"; skip: () => void; idName?: string; name: unknown }) {
  if (!state) return <p className="mt-2 text-xs text-muted">The name, ID number and more are read from a clear photo, on this device.</p>;
  const other = state === "read" && idName && !sameName(name, idName);
  return (
    <div role="status" className={cx("mt-2 flex items-center gap-1.5 text-xs", other ? "text-rust" : "text-muted")}>
      {state === "reading" ? <><ScanLine className="size-4 shrink-0 animate-pulse text-teal" /><span className="flex-1">Reading the ID on this device. The first time takes longer.</span><button type="button" onClick={skip} className="shrink-0 rounded-full bg-white px-3 py-1.5 font-semibold text-teal">Skip</button></>
        : other ? <span>This ID is in the name of <b>{idName}</b>. Is it the right one?</span>
        : state === "read" ? <><CheckCircle2 className="size-3.5 shrink-0 text-leaf" /> Empty details filled in from the ID. Please check them.</>
        : "No details read from this file. Please type them in."}
    </div>
  );
}
