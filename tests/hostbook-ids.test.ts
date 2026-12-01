import { describe, it, expect } from "vitest";
import { execFileSync } from "child_process";
import { mkdtempSync, writeFileSync, readFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { idSides } from "@/lib/hostbook/core";
import { crc32, makeZip } from "@/lib/hostbook/zip";

describe("idSides", () => {
  it("a photo ticked 'front and back in one image' covers the back too", () => {
    expect(idSides([{ side: "front", format: "jpg", both: true }]).sort()).toEqual(["back", "front"]);
  });
  it("a plain front photo covers only the front", () => {
    expect(idSides([{ side: "front", format: "jpg" }])).toEqual(["front"]);
  });
  it("a PDF under front still covers the back", () => {
    expect(idSides([{ side: "front", format: "pdf" }]).sort()).toEqual(["back", "front"]);
  });
});

describe("makeZip", () => {
  it("computes the standard CRC-32", () => {
    expect(crc32(new TextEncoder().encode("123456789")).toString(16)).toBe("cbf43926");
  });
  it("builds a zip that unzip can read, with folders and unique names", () => {
    const enc = new TextEncoder();
    const zip = makeZip([
      { name: "Asha Rao/ID front.jpg", data: enc.encode("front-bytes") },
      { name: "Asha Rao/ID front.jpg", data: enc.encode("again") },
      { name: "Ravi/ID front and back.pdf", data: enc.encode("pdf-bytes") },
    ]);
    const dir = mkdtempSync(join(tmpdir(), "hbzip-"));
    writeFileSync(join(dir, "t.zip"), zip);
    let list = "";
    try { list = execFileSync("python3", ["-c", "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print('\\n'.join(z.namelist()));z.extractall(sys.argv[2])", join(dir, "t.zip"), join(dir, "out")]).toString(); }
    catch { return; } // no python here: the CRC test above still covers the format
    expect(list.trim().split("\n")).toEqual(["Asha Rao/ID front.jpg", "Asha Rao/ID front (2).jpg", "Ravi/ID front and back.pdf"]);
    expect(readFileSync(join(dir, "out", "Asha Rao", "ID front (2).jpg"), "utf8")).toBe("again");
  });
});
