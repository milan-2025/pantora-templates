import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

// The planner app is plain browser JS; load the phone helpers and the bulk-import parsers into a sandbox.
const phones = readFileSync("planner-app/contacts.js", "utf8").split("/** The phone number behind")[0];
const bulk = readFileSync("planner-app/bulk.js", "utf8");
const ctx: Record<string, unknown> = { TextEncoder, TextDecoder, L: () => ["Bride Side", "Groom Side"], esc: (s: string) => s };
vm.createContext(ctx);
vm.runInContext(phones + bulk + ";this.api={parseVcf,bulkFromTable,bulkTable,bulkSide,bulkHeadRow,bulkGuess,bulkMapRows};", ctx);
type Row = Record<string, string>;
const api = ctx.api as {
  parseVcf: (t: string) => Row[];
  bulkFromTable: (cells: string[][], cols: string[], start: number, keepAll?: boolean) => Row[];
  bulkTable: (t: string) => string[][];
  bulkSide: (v: string) => string;
  bulkHeadRow: (aoa: string[][]) => number;
  bulkGuess: (aoa: string[][], hr: number, fields: string[]) => Record<string, number | string>;
  bulkMapRows: (aoa: string[][], hr: number, map: Record<string, number | string>) => Row[];
};
const GUEST_COLS = ["name", "phone", "group", "city", "side", "notes"];

describe("planner bulk import: .vcf", () => {
  it("reads Android vCard 2.1 with quoted-printable Hindi names, mobile first", () => {
    const vcf = "BEGIN:VCARD\r\nVERSION:2.1\r\nFN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:=E0=A4=B0=E0=A4=BE=E0=A4=B9=E0=A5=81=E0=A4=B2=20=E0=A4=B6=E0=A4=B0=\r\n=E0=A5=8D=E0=A4=AE=E0=A4=BE\r\nTEL;HOME:011-2345678\r\nTEL;CELL:+91 98765 43210\r\nEND:VCARD\r\n";
    expect(api.parseVcf(vcf)).toEqual([expect.objectContaining({ name: "राहुल शर्मा", phone: "+91 98765 43210", notes: "Also: 011-2345678" })]);
  });
  it("reads iPhone vCard 3.0: grouped TEL, organisation, city, escaped note, folded photo", () => {
    const vcf = "BEGIN:VCARD\nVERSION:3.0\nN:Kapoor;Anil;;;\nFN:Anil Kapoor\nORG:Kapoor Caterers;\nitem1.TEL;type=CELL;type=pref:+91 99999 11111\nitem2.ADR;type=HOME:;;12 MG Road;Jaipur;RJ;302001;India\nNOTE:Met at Diwali\\, 2025\nPHOTO;ENCODING=b:/9j/4AAQ\n ABAAD\nEND:VCARD\nBEGIN:VCARD\nVERSION:4.0\nFN:Sunita\nTEL;VALUE=uri;TYPE=\"cell\":tel:+44-7700-900123\nEND:VCARD";
    const [a, b] = api.parseVcf(vcf);
    expect(a).toMatchObject({ name: "Anil Kapoor", phone: "+91 99999 11111", role: "Kapoor Caterers", city: "Jaipur", notes: "Met at Diwali, 2025" });
    expect(b).toMatchObject({ name: "Sunita", phone: "+44-7700-900123" });
  });
});

describe("planner bulk import: pasted rows", () => {
  it("maps columns by their headers and skips serial numbers and counts", () => {
    const tsv = "S.No\tGuest Name\tFamily Name\tMobile No.\tCity\tSide\tNo. of guests\n1\tRakesh Gupta\tGupta family\t98100 00001\tAgra\tLadkiwale\t4";
    expect(api.bulkFromTable(api.bulkTable(tsv), GUEST_COLS, 0)).toEqual([{ name: "Rakesh Gupta", group: "Gupta family", phone: "98100 00001", city: "Agra", side: "Ladkiwale" }]);
  });
  it("reads a Google Contacts CSV (first/last name, labelled phones)", () => {
    const csv = "First Name,Middle Name,Last Name,Phone 1 - Label,Phone 1 - Value,Address 1 - City\nRavi,,Verma,Mobile,+91 90000 12345,Pune";
    expect(api.bulkFromTable(api.bulkTable(csv), GUEST_COLS, 0)).toEqual([{ name: "Ravi Verma", phone: "+91 90000 12345", city: "Pune" }]);
  });
  it("without headers, finds the phone column wherever it is", () => {
    expect(api.bulkFromTable(api.bulkTable("9876500001\tAmit Shah\n98765 00002\tRohit Jain"), GUEST_COLS, 0)).toEqual([
      { phone: "9876500001", name: "Amit Shah" },
      { phone: "98765 00002", name: "Rohit Jain" },
    ]);
  });
  it("understands sides typed the Indian way", () => {
    expect(["Ladkiwale", "ladkewale", "Bride's", "dulha", "x"].map(api.bulkSide)).toEqual(["Bride Side", "Groom Side", "Bride Side", "Groom Side", ""]);
  });
});

describe("planner bulk import: blank cells keep names and numbers together", () => {
  it("a pasted number column keeps its blank cells in place", () => {
    const list = api.bulkFromTable(api.bulkTable("98100 00001\n\n98100 00003\n\n98100 00005\n"), GUEST_COLS, 1, true);
    expect(list.map((o) => o.phone || "")).toEqual(["98100 00001", "", "98100 00003", "", "98100 00005"]);
  });
  it("a pasted names column with gaps keeps its gaps", () => {
    expect(api.bulkFromTable(api.bulkTable("Amit\n\nSita\n"), GUEST_COLS, 0, true).map((o) => o.name || "")).toEqual(["Amit", "", "Sita"]);
  });
});

describe("planner bulk import: Excel column matching", () => {
  const aoa = [
    ["My Wedding Guests"], [],
    ["Sr", "Naam", "Parivar", "Mobile No", "Alt number", "Shehar", "Kis taraf"],
    ["1", "Amit Kumar", "Kumar family", "9810000001", "", "Agra", "Ladkiwale"],
    ["2", "Ravi Das", "Das family", "", "", "Delhi", "Ladkewale"],
    [],
    ["3", "Sita Ram", "", "9810000003", "9810000033", "Agra", ""],
  ];
  const fields = ["name", "phone", "phone2", "group", "city", "side", "notes"];
  it("finds the heading row under a title and guesses every column", () => {
    const hr = api.bulkHeadRow(aoa);
    expect(hr).toBe(2);
    expect(api.bulkGuess(aoa, hr, fields)).toEqual({ name: 1, phone: 3, phone2: 4, group: 2, city: 5, side: 6, notes: -1 });
  });
  it("maps rows by the chosen columns without moving anything between rows", () => {
    const map = api.bulkGuess(aoa, 2, fields);
    expect(api.bulkMapRows(aoa, 2, map)).toEqual([
      { name: "Amit Kumar", phone: "9810000001", group: "Kumar family", city: "Agra", side: "Ladkiwale" },
      { name: "Ravi Das", group: "Das family", city: "Delhi", side: "Ladkewale" },
      { name: "Sita Ram", phone: "9810000003", city: "Agra", notes: "Also: 9810000033" },
    ]);
  });
  it("joins first and last name columns", () => {
    const g = [["First Name", "Last Name", "Phone"], ["Ravi", "Verma", "9000012345"]];
    const map = api.bulkGuess(g, 0, fields);
    expect(map.name).toBe("fl:0:1");
    expect(api.bulkMapRows(g, 0, map)[0]).toMatchObject({ name: "Ravi Verma", phone: "9000012345" });
  });
});
