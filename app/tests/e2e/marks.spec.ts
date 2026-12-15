// Marks sit on their letters: titlos, breathings, accents, the kamora, the paerok and the letters
// written above, in each Slavonic typeface, in each browser engine. On a canvas, the ink a mark adds
// must have its horizontal centre over its base letter's advance, give or take 15%: the word is
// drawn up to the end of the mark's letter, with the mark and without it. The letters after it are
// left out because a typeface may set the letter a little narrower under a mark (Noto Serif's і
// loses its dot), which would move them. The words are drawn into an image kept with the results.
import { expect, test } from "@playwright/test";
import { writeFileSync } from "node:fs";

// Written with escapes, as the data has them. Between them the words carry every mark each text
// uses, each in its commonest word, and the old letters ꙇ and ꙑ. Old text has no acute or psili,
// today's text no palatalization, dasia or plain breve.
const OLD = [
  "\u0460\u0483\u0447\u0435", // Ѡ҃че: titlo
  "\u0433\u0483\u043b\u0484\u046d", // г҃л҄ѭ: titlo, palatalization
  "\ua647\u0485", // ꙇ҅: dasia
  "\u043e\u0306\u0442\u044a", // о̆тъ: breve
  "\u0460\u0308", // Ѡ̈: diaeresis
  "\u0413\u044c\u0300\u0483", // Гь̀҃: grave, titlo
  "\u0431\ua651\u2ded\u0487", // бꙑⷭ҇: letter es above, pokrytie
  "\u043f\u2dec\u0487\u043a\u0430", // пⷬ҇ка: letter er above, pokrytie
  "\u0447\u043b\u2de6\u0487\u0432\u0430", // члⷦ҇ва: letter ka above, pokrytie
  "\u043f\u2dee\u0487\u0438\u0446\u0467", // пⷮ҇ицѧ: letter te above, pokrytie
  "\u0433\u2de9\u0487\u044a", // гⷩ҇ъ: letter en above, pokrytie
  "\u043a\u043b\u0467\u2df1\u0487", // клѧⷱ҇: letter che above, pokrytie
  "\u043d\u0483\u0431\u0441\u2def\u0487\u044a", // н҃бсⷯ҇ъ: titlo, letter ha above, pokrytie
  "\u0444\u2de7\u0487\u0438\u043f\u0430", // фⷧ҇ипа: letter el above, pokrytie
  "\u0430\u043d\u2df8\u0487\u043b\u0430", // анⷸ҇ла: letter djerv above, pokrytie
  "\u043d\u2de0\u0487\u0441\u043a\u0430\u0430\u0433\u043e", // нⷠ҇скааго: letter be above, pokrytie
  "\u043f\u0440\u0438\u0441\u0442\u046b\u2deb\u0487\u0441\u0442\u0435", // пристѫⷫ҇сте: letter pe above, pokrytie
  "\u0446\u0440\u043a\u2de1\u0487\u044a", // цркⷡ҇ъ: letter ve above, pokrytie
  "\u043e\u0442\u2df0\u0487\u044a", // отⷰ҇ъ: letter tse above, pokrytie
  "\ua646\u0441\u043a\u043e\u043d\u0438", // Ꙇскони
  "\u0431\ua651\u0441\u0442\u044a", // бꙑстъ
];
const TODAY = [
  "\u0438\u0486\u0301\u0436\u0435", // и҆́же: psili, acute
  "\u0454\u0486\u0441\u045d", // є҆сѝ: psili
  "\u043d\u0431\u0483\u0441\u0463\u0301\u0445\u044a", // нб҃сѣ́хъ: titlo, acute
  "\u0441\u0442\u0483\u0438\u0301\u0442\u0441\u0467", // ст҃и́тсѧ: titlo, acute
  "\u0431\u0463\u0300", // бѣ̀: grave
  "\u0456\u0486\u0438\u0483\u0441\u044a", // і҆и҃съ: psili, titlo
  "\u0433\u0434\u2ded\u0487\u0438", // гдⷭ҇и: letter es above, pokrytie
  "\u0454\u0486\u0434\u0438\u0311\u043d\u044b", // є҆ди̑ны: psili, kamora
  "\u043f\u0440\u0435\u0434\u033e", // пред̾: paerok
  "\u043f\u0440\u0432\u2de3\u043d\u044b\u0445\u044a", // првⷣныхъ: letter de above
  "\u043f\u0440\u2dea\u0487\u0440\u043e\u0301\u043a\u044a", // прⷪ҇ро́къ: letter o above, pokrytie, acute
  "\u0454\u0486\u0475\u2de2\u0487\u043b\u0457\u0435", // є҆ѵⷢ҇лїе: psili, letter ghe above, pokrytie
];
// Each typeface is tried on the words it shows: Iskoni Old the old text, Iskoni Today today's
// text, and Iskoni Plain both
const FAMILIES: [string, string[]][] = [
  ["Iskoni Old", OLD],
  ["Iskoni Today", TODAY],
  ["Iskoni Plain", [...OLD, ...TODAY]],
];
const marksIn = (words: string[]) => words.join("").match(/\p{M}/gu)?.length ?? 0;

type Mark = { family: string; word: string; mark: string; base: string; centre: number; start: number; advance: number; pixels: number };

test("marks sit on their letters", async ({ page }, testInfo) => {
  await page.goto("sources/");
  const { marks, images } = await page.evaluate(
    async ({ families }) => {
      const SIZE = 72;
      const W = 960;
      const H = 170;
      const X = 40;
      const Y = 120;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const g = canvas.getContext("2d", { willReadFrequently: true })!;
      const draw = (text: string, family: string) => {
        g.clearRect(0, 0, W, H);
        g.font = `${SIZE}px "${family}"`;
        g.fillStyle = "#000";
        g.fillText(text, X, Y);
        return g.getImageData(0, 0, W, H).data;
      };
      const width = (text: string, family: string) => {
        g.font = `${SIZE}px "${family}"`;
        return g.measureText(text).width;
      };
      const isMark = (c: string) => /\p{M}/u.test(c);
      const marks: Mark[] = [];
      const images: Record<string, string> = {};
      for (const [family, words] of families) {
        await document.fonts.load(`${SIZE}px "${family}"`, words.join(""));
        for (const word of words) {
          const chars = Array.from(word);
          chars.forEach((c, i) => {
            if (!isMark(c)) return;
            let b = i - 1;
            while (b > 0 && isMark(chars[b])) b--;
            let end = i + 1;
            while (end < chars.length && isMark(chars[end])) end++;
            const full = draw(chars.slice(0, end).join(""), family);
            const less = draw(chars.slice(0, end).filter((_, j) => j !== i).join(""), family);
            let sum = 0;
            let pixels = 0;
            for (let p = 3; p < full.length; p += 4) {
              if (full[p] > 128 && less[p] < 64) {
                sum += ((p - 3) / 4) % W;
                pixels++;
              }
            }
            const before = width(chars.slice(0, b).join(""), family);
            marks.push({
              family,
              word,
              mark: `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`,
              base: chars[b],
              centre: pixels ? sum / pixels : Number.NaN,
              start: X + before,
              advance: width(chars.slice(0, b + 1).join(""), family) - before,
              pixels,
            });
          });
        }
        // every word in this typeface, for people to look at
        const sheet = document.createElement("canvas");
        sheet.width = 1100;
        sheet.height = 70 * words.length + 30;
        const s = sheet.getContext("2d")!;
        s.fillStyle = "#fbfaf7";
        s.fillRect(0, 0, sheet.width, sheet.height);
        s.fillStyle = "#1d1b18";
        s.font = `48px "${family}"`;
        words.forEach((w, n) => s.fillText(w, 20, 60 + 70 * n));
        images[family] = sheet.toDataURL("image/png");
      }
      return { marks, images };
    },
    { families: FAMILIES },
  );
  for (const [family, url] of Object.entries(images)) {
    const path = testInfo.outputPath(`marks-${family.replace(/\s+/g, "-").toLowerCase()}.png`);
    writeFileSync(path, Buffer.from(url.split(",")[1], "base64"));
    await testInfo.attach(`marks in ${family}`, { path, contentType: "image/png" });
  }
  // every mark of every word, in each typeface
  expect(marks).toHaveLength(FAMILIES.reduce((n, [, words]) => n + marksIn(words), 0));
  const astray = marks
    .filter((m) => !(m.pixels > 0 && m.centre >= m.start - 0.15 * m.advance && m.centre <= m.start + 1.15 * m.advance))
    .map((m) => `${m.family}: ${m.mark} in ${m.word} is centred at ${m.centre.toFixed(1)}, its letter ${m.base} spans ${m.start.toFixed(1)}–${(m.start + m.advance).toFixed(1)} (${m.pixels} pixels of ink)`);
  expect(astray).toEqual([]);
});
