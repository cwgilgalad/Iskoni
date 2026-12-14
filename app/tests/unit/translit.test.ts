import { expect, test } from "vitest";
import { translit } from "../../src/lib/translit";

test("translit gives a Latin reading of a Slavonic word", () => {
  expect(translit("Отьче")).toBe("otĭče");
  expect(translit("Ꙇскони")).toBe("iskoni");
  expect(translit("бѫдетъ")).toBe("bǫdetŭ");
  expect(translit("ꙗко")).toBe("jako");
  expect(translit("цѣсарьствие")).toBe("cěsarĭstvie");
  expect(translit("Ѡ҃че")).toBe("ōče");
  expect(translit("вꙑ")).toBe("vy");
  expect(translit("на́шъ")).toBe("našŭ");
  expect(translit("ѿ")).toBe("ot");
});

test("translit reads digraphs, superscript letters and the letters' variants", () => {
  expect(translit("ᲂу҆̀бо")).toBe("ubo");
  expect(translit("Оучител҄ю")).toBe("učitelju");
  expect(translit("гдⷭ҇и")).toBe("gdsi");
  expect(translit("ѕѣло")).toBe("dzělo");
  expect(translit("ѩзꙑкъ")).toBe("językŭ");
  expect(translit("ѯ ѱ ѳ ѵ ꙉ щ")).toBe("ks ps th ü đ št");
});

test("signs for a dropped jer are dropped, and the rarer letters are read", () => {
  expect(translit("вꙿсе")).toBe("vse");
  expect(translit("вⸯсе")).toBe("vse");
  expect(translit("свꙙтааго")).toBe("svętaago");
  expect(translit("ѽ")).toBe("ō");
  expect(translit("моя")).toBe("moja");
});

test("a letter the table doesn't name passes through", () => {
  expect(translit("ab ʼ 7")).toBe("ab ʼ 7");
});
