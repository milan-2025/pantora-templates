"use client";
/**
 * Reads the name and ID number off an ID photo, on this device: the photo isn't sent anywhere to be read. The reader
 * (Tesseract, public/ocr/<version>/) is about 7 MB, fetched the first time it's needed and then kept by the browser.
 */
import { useEffect, useRef, useState } from "react";
import type { Worker } from "tesseract.js";
import { istDay } from "@/lib/hostbook/core";
import { readIdText, readScore, type IdRead } from "@/lib/hostbook/quick";
import { fileKind } from "./api";

/** Must match the tesseract.js version in package.json: the files there are copied from that package. */
const FILES = "/ocr/7.0.0";
let starting: Promise<Worker> | null = null;

/** Gets the reader ready ahead of the first photo. Safe to call many times. */
export function warmReader() {
  starting ??= import("tesseract.js").then(({ createWorker }) => createWorker("eng", 1, {
    workerPath: `${FILES}/worker.min.js`, corePath: `${FILES}/tesseract-core-simd-lstm.wasm.js`, langPath: FILES, workerBlobURL: false, errorHandler: () => {},
  })).catch((e) => { starting = null; throw e; });
  return starting;
}
/** Stops any reading and frees its memory. */
export function closeReader() {
  const w = starting;
  starting = null;
  w?.then((x) => x.terminate()).catch(() => null);
}

/** The photo in grey, at a size that reads well, turned by quarter turns. */
function draw(img: ImageBitmap, turns: number) {
  const scale = Math.min(2, 1800 / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
  const c = document.createElement("canvas");
  c.width = turns % 2 ? h : w; c.height = turns % 2 ? w : h;
  const x = c.getContext("2d")!;
  x.filter = "grayscale(1) contrast(1.15)";
  x.translate(c.width / 2, c.height / 2);
  x.rotate((turns * Math.PI) / 2);
  x.drawImage(img, -w / 2, -h / 2, w, h);
  return c;
}

/** What could be read, or null when there's nothing to go on (a PDF, or a photo this browser can't open). */
export async function readId(file: File, stopped: () => boolean): Promise<IdRead | null> {
  if (fileKind(file) !== "image") return null;
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) return null;
  try {
    const worker = await warmReader();
    let best: IdRead | null = null;
    // As taken first; then sideways either way and upside down, for a photo that was turned.
    for (const turns of [0, 1, 3, 2]) {
      if (stopped()) return null;
      const { data } = await worker.recognize(draw(img, turns));
      const r = readIdText(data.text, istDay());
      if (!best || readScore(r) > readScore(best)) best = r;
      // Knowing what kind of ID it is means the photo was the right way up.
      if (r.idType) break;
    }
    return best;
  } finally { img.close(); }
}

/** `readId` that never fails or hangs: null after a minute, or as soon as it's stopped (stopping closes the reader mid-photo). */
export function readIdOrStop(file: File, stopped: () => boolean): Promise<IdRead | null> {
  return new Promise((ok) => {
    const from = Date.now();
    const t = setInterval(() => { if (stopped() || Date.now() - from > 60_000) done(null); }, 100);
    const done = (r: IdRead | null) => { clearInterval(t); ok(r); };
    readId(file, stopped).then(done, () => done(null));
  });
}

/** For a form: reads photos one after another. `skip` gives up on the ones being read, and so does closing the form. */
export function useIdReader() {
  const round = useRef(0), last = useRef<Promise<unknown>>(Promise.resolve());
  const [tools] = useState(() => ({
    read(file: File): Promise<IdRead | null> {
      const mine = round.current;
      const stopped = () => mine !== round.current;
      const job = last.current.then(() => (stopped() ? null : readIdOrStop(file, stopped)));
      last.current = job;
      return job;
    },
    skip() { round.current++; closeReader(); },
  }));
  useEffect(() => tools.skip, [tools]);
  return tools;
}
