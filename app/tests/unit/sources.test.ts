import { describe, expect, test } from "vitest";
import { creditLines, licenseFile, textGroups } from "../../src/lib/sources";
import type { CatalogText } from "../../src/lib/types";

describe("the sources page", () => {
  test("a treebank text's credits read as a few lines", () => {
    // Codex Marianus in the catalog, the printed title shortened
    const lines = creditLines({
      annotator: "Marek Majer (4303 sentences) and Hanne Eckhoff (1335 sentences)",
      date: "26 April 2023",
      distributor: "Department of Philosophy, Classics, History of Arts and Ideas",
      "distributor-address": "PO Box 1020 Blindern, N-0315 Oslo",
      editor: "Hanne Eckhoff",
      "electronic-text-editor": "Jouko Lindstedt",
      "electronic-text-license": "unknown",
      "electronic-text-original-url": "http://www.helsinki.fi/slaavilaiset/ccmh/MAR.TXT",
      "electronic-text-place": "Helsinki",
      "electronic-text-publisher": "Corpus Cyrillo-Methodianum Helsingiense",
      funder: "Research Council of Norway",
      principal: "Dag Trygve Truslew Haug",
      "printed-text-date": "1883",
      "printed-text-editor": "Vatroslav Jagić",
      "printed-text-place": "Berlin",
      "printed-text-publisher": "Apud Weidmannos",
      "printed-text-title": "Quattuor evangeliorum versionis Palaeoslovenicae Codex Marianus glagoliticus",
      "reference-system": "Standard Bible reference system",
      reviewer: "Hanne Eckhoff (6286 sentences)",
    });
    expect(lines).toEqual([
      {
        what: "Printed edition",
        text: "Vatroslav Jagić; Quattuor evangeliorum versionis Palaeoslovenicae Codex Marianus glagoliticus; Berlin: Apud Weidmannos; 1883",
      },
      {
        what: "Electronic text",
        text: "Jouko Lindstedt; Corpus Cyrillo-Methodianum Helsingiense; Helsinki; http://www.helsinki.fi/slaavilaiset/ccmh/MAR.TXT; license: unknown",
      },
      {
        what: "Treebank",
        text: "Dag Trygve Truslew Haug (principal investigator); Hanne Eckhoff (editor); Department of Philosophy, Classics, History of Arts and Ideas (distributor); Research Council of Norway (funder); dated 26 April 2023",
      },
      { what: "Annotated by", text: "Marek Majer (4303 sentences) and Hanne Eckhoff (1335 sentences)" },
      { what: "Reviewed by", text: "Hanne Eckhoff (6286 sentences)" },
    ]);
  });

  test("a name given twice is written once, and a credit the page doesn't know keeps its own name", () => {
    expect(
      creditLines({
        "electronic-text-editor": "Ulrik Sandborg-Petersen",
        "electronic-text-publisher": "Ulrik Sandborg-Petersen",
        "electronic-text-license": "Public domain",
        "electronic-text-license-url": "https://en.wikipedia.org/wiki/Public_domain",
        "transcription-note": "Checked twice",
      }),
    ).toEqual([
      { what: "Electronic text", text: "Ulrik Sandborg-Petersen; license: Public domain" },
      { what: "Transcription note", text: "Checked twice" },
    ]);
  });

  test("texts are grouped as a reader looks for them, with any other text last", () => {
    const t = (title: string) => ({ title, date: "1", license: "Public domain", role: "", script: "Latin" }) as CatalogText;
    const groups = textGroups({ kjv: t("King James Version"), x: t("A new text"), marianus: t("Codex Marianus"), elis: t("Elizabeth Bible"), "greek-nt": t("Greek New Testament") });
    expect(groups.map((g) => [g.name, g.texts.map(([id]) => id)])).toEqual([
      ["Old texts", ["marianus"]],
      ["Greek texts", ["greek-nt"]],
      ["Today's text", ["elis"]],
      ["Translations", ["kjv"]],
      ["Other texts", ["x"]],
    ]);
  });

  test("each license names its file in the data", () => {
    expect(licenseFile("CC BY-NC-SA 4.0")).toBe("treebank/LICENSE.txt");
    expect(licenseFile("GPL-3.0")).toBe("ponomar/LICENSE.txt");
    expect(licenseFile("Public domain (under Crown copyright in the UK only)")).toBe("public/README.txt");
    expect(licenseFile("CC0 1.0")).toBeUndefined();
  });
});
