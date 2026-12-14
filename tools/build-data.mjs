// Combines tools/raw.json + tools/content.json + tools/glosses.json
// into js/data.js. Fails loudly if any Arabic word has no Russian gloss.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const raw = JSON.parse(readFileSync("tools/raw.json", "utf8"));
const content = JSON.parse(readFileSync("tools/content.json", "utf8"));
const glosses = JSON.parse(readFileSync("tools/glosses.json", "utf8"));

const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08F0-\u08FF]/g;

// Consonant skeleton: drops all Quranic marks and unifies alef/ya forms.
// This makes the dictionary robust against diacritic encoding differences.
function skeleton(word) {
  return word
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(MARKS, "")
    .replace(/\u0640/g, "");
}

const baseBySkeleton = new Map();
for (const [word, ru] of Object.entries(glosses.base)) {
  const sk = skeleton(word);
  if (baseBySkeleton.has(sk) && baseBySkeleton.get(sk) !== ru) {
    console.warn(`gloss collision for "${sk}": "${baseBySkeleton.get(sk)}" vs "${ru}" (keeping first)`);
  } else if (!baseBySkeleton.has(sk)) {
    baseBySkeleton.set(sk, ru);
  }
}

const overridesBySkeleton = {};
for (const [ayahKey, map] of Object.entries(glosses.overrides || {})) {
  overridesBySkeleton[ayahKey] = {};
  for (const [word, ru] of Object.entries(map)) {
    overridesBySkeleton[ayahKey][skeleton(word)] = ru;
  }
}

function lookupGloss(word, key, occ) {
  const sk = skeleton(word);
  const override = overridesBySkeleton[key]?.[sk];
  if (override) {
    if (Array.isArray(override)) {
      const n = occ[sk] || 0;
      occ[sk] = n + 1;
      return override[Math.min(n, override.length - 1)];
    }
    return override;
  }
  return baseBySkeleton.get(sk) || null;
}

const missing = new Map();
const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const hadithList = (h) => (h ? (Array.isArray(h) ? h : [h]) : null);

function buildAyah(ayah, focus) {
  const key = `${ayah.surah}:${ayah.ayah}`;
  const words = [];
  const tokens = ayah.ar.split(/\s+/).filter((t) => /\p{L}/u.test(t));
  const occurrences = {};
  tokens.forEach((token, wi) => {
    const ru = lookupGloss(token, key, occurrences);
    if (!ru) {
      if (!missing.has(token)) missing.set(token, []);
      missing.get(token).push(key);
    }
    const word = { ar: token, ru: ru || "" };
    if (focus && wi >= focus[0] && wi < focus[1]) word.focus = true;
    words.push(word);
  });

  let arHtml = null;
  if (focus) {
    let wi = 0;
    arHtml = ayah.ar
      .split(/\s+/)
      .map((token) => {
        const isWord = /\p{L}/u.test(token);
        const highlighted = isWord && wi >= focus[0] && wi < focus[1];
        if (isWord) wi++;
        return highlighted ? '<span class="dua-focus">' + escapeHtml(token) + "</span>" : escapeHtml(token);
      })
      .join(" ");
  }

  const out = {
    key,
    n: ayah.ayah,
    ar: ayah.ar,
    ru: ayah.translations.kuliev,
    translations: ayah.translations,
    audioNumber: ayah.audioNumber,
    words,
  };
  if (arHtml) out.arHtml = arHtml;
  if (focus) out.focus = focus;
  return out;
}

const surahs = raw.surahs.map((s) => {
  const meta = content.surahs[String(s.number)] || {};
  const item = {
    id: `surah-${s.number}`,
    kind: "surah",
    number: s.number,
    name: meta.nameRu || s.name,
    arName: s.arName.replace(/^سُورَةُ\s*/, ""),
    subtitle: meta.subtitle || "",
    why: meta.why || "",
    ayahs: s.ayahs.map(buildAyah),
  };
  const h = hadithList(meta.hadith);
  if (h) item.hadith = h;
  return item;
});

const ayahPool = [...raw.surahs.flatMap((s) => s.ayahs), ...raw.duas];
const ayahByKey = new Map(ayahPool.map((d) => [`${d.surah}:${d.ayah}`, d]));

const duas = content.duas.map((d) => {
  const ayahs = d.keys.map((key) => {
    const ayah = ayahByKey.get(key);
    if (!ayah) throw new Error(`Dua ayah ${key} was not fetched`);
    return buildAyah(ayah);
  });
  return {
    id: `dua-${d.id}`,
    kind: "dua",
    name: d.nameRu,
    arName: d.arName,
    subtitle: d.whoRu,
    why: d.context,
    ...(d.hadith ? { hadith: hadithList(d.hadith) } : {}),
    ayahs,
  };
});

const occasions = (content.occasions || []).map((o) => {
  const ayahs = o.keys.map((key) => {
    const ayah = ayahByKey.get(key);
    if (!ayah) throw new Error(`Occasion ayah ${key} was not fetched`);
    return buildAyah(ayah, o.focus ? o.focus[key] : undefined);
  });
  return {
    id: `occ-${o.id}`,
    kind: "occasion",
    name: o.title,
    arName: o.arTitle,
    subtitle: "Дуа по случаю",
    why: o.note,
    ...(o.hadith ? { hadith: hadithList(o.hadith) } : {}),
    ayahs,
  };
});

const sunna = (content.sunna || []).map((o) => {
  const ayahs = o.keys.map((key) => {
    const ayah = ayahByKey.get(key);
    if (!ayah) throw new Error(`Sunna ayah ${key} was not fetched`);
    return buildAyah(ayah);
  });
  return {
    id: `sunna-${o.id}`,
    kind: "sunna",
    name: o.nameRu,
    arName: o.arName,
    subtitle: o.subtitle,
    why: o.why,
    hadith: hadithList(o.hadith),
    basmala: !!o.basmala,
    ayahs,
  };
});

if (missing.size) {
  for (const [word, where] of missing) {
    console.error(`MISSING GLOSS: ${word}  (${[...new Set(where)].join(", ")})`);
  }
  process.exitCode = 1;
} else {
  const data = { surahs, duas, occasions, sunna };
  mkdirSync("js", { recursive: true });
  writeFileSync(
    "js/data.js",
    `// Generated by tools/build-data.mjs. Do not edit by hand.\nwindow.QMEM_DATA = ${JSON.stringify(data, null, 2)};\n`,
    "utf8"
  );
  const all = [...surahs, ...duas, ...occasions, ...sunna];
  const ayahCount = all.reduce((n, i) => n + i.ayahs.length, 0);
  const wordCount = all.reduce(
    (n, i) => n + i.ayahs.reduce((m, a) => m + a.words.length, 0),
    0
  );
  console.log(`js/data.js: ${surahs.length} surahs, ${duas.length} duas, ${occasions.length} occasions, ${sunna.length} sunna, ${ayahCount} ayahs, ${wordCount} words`);
}
