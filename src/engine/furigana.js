const KANJI_REGEX = /[\u4E00-\u9FFF\u3400-\u4DBF\u3005\u3006]/;
const HIRAGANA_ONLY_REGEX = /^[\u3041-\u3096\u309D\u309E\u30FC]+$/;

/**
 * Convert Katakana characters to Hiragana.
 * Keeps prolonged sound marks (ー) and non-Katakana characters unchanged.
 */
export function katakanaToHiragana(str) {
  if (!str) return "";
  return str.replace(/[\u30A1-\u30F6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60)
  );
}

/**
 * Check whether a string contains any Kanji character.
 */
export function hasKanji(str) {
  return KANJI_REGEX.test(str);
}

/**
 * Check whether text looks like Japanese worth auto-converting
 * (contains Kanji or Katakana).
 */
export function shouldAutoConvert(text) {
  if (!text) return false;
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 200) return false;
  return /[\u4E00-\u9FFF\u3400-\u4DBF\u3005\u30A1-\u30F6]/.test(trimmed);
}

/**
 * Split a surface form and its hiragana reading into Furigana segments,
 * stripping matching okurigana / kana prefixes and infixes.
 *
 * Example:
 *   splitOkurigana("先生", "せんせい") -> [{ text: "先生", ruby: "せんせい" }]
 *   splitOkurigana("食べる", "たべる") -> [{ text: "食", ruby: "た" }, { text: "べる", ruby: null }]
 *   splitOkurigana("受け取る", "うけとる") -> [{ text: "受", ruby: "う" }, { text: "け", ruby: null }, { text: "取", ruby: "と" }, { text: "る", ruby: null }]
 */
export function splitOkurigana(surface, reading) {
  if (!surface) return [];
  if (!reading || !hasKanji(surface) || surface === reading) {
    return [{ text: surface, ruby: null }];
  }

  // Split surface into alternating runs of kana (hiragana/katakana) and non-kana (kanji)
  const parts = [];
  let current = "";
  let currentIsKana = null;

  for (const ch of surface) {
    const isKana = /[\u3041-\u3096\u30A1-\u30F6\u30FC]/.test(ch);
    if (currentIsKana === null || currentIsKana === isKana) {
      current += ch;
      currentIsKana = isKana;
    } else {
      parts.push({ text: current, isKana: currentIsKana });
      current = ch;
      currentIsKana = isKana;
    }
  }
  if (current) {
    parts.push({ text: current, isKana: currentIsKana });
  }

  // If the whole token is non-kana (e.g. pure Kanji), return a single ruby segment
  if (parts.length === 1) {
    return [{ text: surface, ruby: reading }];
  }

  // Build a regex from the parts to align kana anchors with the hiragana reading
  const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patternParts = parts.map((p) =>
    p.isKana ? `(${escapeRegex(katakanaToHiragana(p.text))})` : "(.+?)"
  );
  const alignRegex = new RegExp(`^${patternParts.join("")}$`);
  const match = reading.match(alignRegex);

  if (!match) {
    // Fallback: annotate the whole surface form if irregular reading cannot align
    return [{ text: surface, ruby: reading }];
  }

  const segments = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const matchedReading = match[i + 1];
    if (part.isKana) {
      segments.push({ text: part.text, ruby: null });
    } else {
      segments.push({ text: part.text, ruby: matchedReading });
    }
  }
  return segments;
}

/**
 * Convert Kuromoji tokens into a structured result containing:
 * - original: original text
 * - hiragana: full plain Hiragana reading
 * - segments: array of { text, ruby } for Furigana (<ruby>) rendering
 */
export function tokensToResult(tokens) {
  let original = "";
  let hiragana = "";
  const segments = [];

  for (const token of tokens) {
    const surface = token.surface_form || "";
    original += surface;

    const rawReading = token.reading && token.reading !== "*" ? token.reading : null;
    const tokenHiragana = rawReading
      ? katakanaToHiragana(rawReading)
      : katakanaToHiragana(surface);

    // For plain hiragana output, use tokenHiragana when reading exists or surface is katakana
    if (rawReading) {
      hiragana += tokenHiragana;
    } else if (HIRAGANA_ONLY_REGEX.test(surface)) {
      hiragana += surface;
    } else {
      hiragana += tokenHiragana;
    }

    if (hasKanji(surface) && rawReading) {
      const split = splitOkurigana(surface, tokenHiragana);
      segments.push(...split);
    } else {
      segments.push({ text: surface, ruby: null });
    }
  }

  // Merge adjacent plain-text (ruby === null) segments for cleaner DOM
  const merged = [];
  for (const seg of segments) {
    const prev = merged[merged.length - 1];
    if (prev && prev.ruby === null && seg.ruby === null) {
      prev.text += seg.text;
    } else {
      merged.push({ ...seg });
    }
  }

  return {
    original,
    hiragana,
    segments: merged,
  };
}
