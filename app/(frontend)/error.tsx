"use client";

import { useEffect } from "react";
import Link from "next/link";
import { LogoMark } from "@/components/Logo";
import { buttonClasses } from "@/components/ui/Button";
import { reloadOnChunkError } from "@/lib/chunkReload";

/** Shown instead of a page that failed. A failed script download reloads the page once by itself. */
export default function PageError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error);
    reloadOnChunkError(error);
  }, [error]);

  return (
    <main className="bg-glow grid min-h-screen place-items-center px-4 text-center">
      <div>
        <LogoMark className="mx-auto mb-6 size-20" />
        <h1 className="font-display text-4xl md:text-5xl">This page didn’t open properly</h1>
        <p className="mx-auto mt-4 max-w-md text-lg text-charcoal/75">
          Please try again. If it keeps happening, message us and we’ll help straight away.
        </p>
        {/* "Try again" reloads the whole page: a failed script download needs fresh files, not just a re-render. */}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => window.location.reload()} className={buttonClasses({ size: "lg" })}>
            Try again
          </button>
          <Link href="/" className={buttonClasses({ size: "lg", variant: "outline" })}>
            Go to the homepage
          </Link>
        </div>
      </div>
    </main>
  );
}
