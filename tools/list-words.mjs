// Lists every unique Arabic word used in the memorization content,
// so the Russian gloss dictionary can cover all of them.
import { readFileSync } from "node:fs";

const raw = JSON.parse(readFileSync("tools/raw.json", "utf8"));
const words = new Map();

function addAyah(ayah, location) {
  const tokens = ayah.ar.split(/\s+/).filter((t) => /\p{L}/u.test(t));
  for (const t of tokens) {
    if (!words.has(t)) words.set(t, []);
    words.get(t).push(location);
  }
}

for (const s of raw.surahs) {
  for (const a of s.ayahs) addAyah(a, `${s.number}:${a.ayah}`);
}
for (const d of raw.duas) addAyah(d, `${d.surah}:${d.ayah}`);

const sorted = [...words.entries()].sort((a, b) => b[1].length - a[1].length);
for (const [w, locs] of sorted) {
  console.log(`${w}\t${locs.length}\t${locs.slice(0, 6).join(",")}`);
}
console.log(`TOTAL unique: ${sorted.length}`);
