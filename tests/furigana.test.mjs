import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import {
  katakanaToHiragana,
  splitOkurigana,
  tokensToResult,
  shouldAutoConvert,
} from "../src/engine/furigana.js";

const require = createRequire(import.meta.url);
const kuromoji = require("kuromoji");
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dicPath = path.resolve(__dirname, "../node_modules/kuromoji/dict");

function buildTokenizer() {
  return new Promise((resolve, reject) => {
    kuromoji.builder({ dicPath }).build((err, tokenizer) => {
      if (err) reject(err);
      else resolve(tokenizer);
    });
  });
}

test("katakanaToHiragana converts Katakana accurately", () => {
  assert.equal(katakanaToHiragana("センセイ"), "せんせい");
  assert.equal(katakanaToHiragana("ニホンゴ"), "にほんご");
  assert.equal(katakanaToHiragana("コーヒー"), "こーひー");
});

test("splitOkurigana separates okurigana from kanji", () => {
  assert.deepEqual(splitOkurigana("先生", "せんせい"), [
    { text: "先生", ruby: "せんせい" },
  ]);
  assert.deepEqual(splitOkurigana("食べる", "たべる"), [
    { text: "食", ruby: "た" },
    { text: "べる", ruby: null },
  ]);
  assert.deepEqual(splitOkurigana("受け取る", "うけとる"), [
    { text: "受", ruby: "う" },
    { text: "け", ruby: null },
    { text: "取", ruby: "と" },
    { text: "る", ruby: null },
  ]);
});

test("shouldAutoConvert detects Japanese Kanji/Katakana and ignores English", () => {
  assert.equal(shouldAutoConvert("先生"), true);
  assert.equal(shouldAutoConvert("コーヒー"), true);
  assert.equal(shouldAutoConvert("hello world"), false);
  assert.equal(shouldAutoConvert("12345"), false);
  assert.equal(shouldAutoConvert(""), false);
});

test("End-to-end Kuromoji conversion for common Japanese words and sentences", async () => {
  const tokenizer = await buildTokenizer();

  const sensei = tokensToResult(tokenizer.tokenize("先生"));
  assert.equal(sensei.hiragana, "せんせい");
  assert.deepEqual(sensei.segments, [{ text: "先生", ruby: "せんせい" }]);

  const nihongo = tokensToResult(tokenizer.tokenize("日本語"));
  assert.equal(nihongo.hiragana, "にほんご");

  const kyou = tokensToResult(tokenizer.tokenize("今日"));
  assert.equal(kyou.hiragana, "きょう");

  const sentence = tokensToResult(tokenizer.tokenize("新しい本を読む"));
  assert.equal(sentence.hiragana, "あたらしいほんをよむ");
  assert.deepEqual(sentence.segments, [
    { text: "新", ruby: "あたら" },
    { text: "しい", ruby: null },
    { text: "本", ruby: "ほん" },
    { text: "を", ruby: null },
    { text: "読", ruby: "よ" },
    { text: "む", ruby: null },
  ]);
});
