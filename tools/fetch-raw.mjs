// Fetches Arabic (Uthmani) text, Russian translation (Kuliev) and audio
// reference numbers from alquran.cloud, and stores them in tools/raw.json.
import { writeFileSync, mkdirSync } from "node:fs";

const SURAHS = [1, 112, 113, 114, 108, 103, 109, 110, 97, 105];
const DUAS = [
  "21:87", // Yunus
  "20:25", "20:26", "20:27", "20:28", // Musa
  "14:40", "14:41", // Ibrahim
  "21:83", // Ayyub
  "21:89", // Zakariya
  "7:23", // Adam
  "27:19", // Sulayman
  "28:16", // Musa, repentance
  "18:10", // people of the Cave
  "28:24", // Musa at the well
  "37:100", // Ibrahim, righteous offspring
  "26:83", // Ibrahim, wisdom
  "23:97", "23:98", // protection from shaytan
  "23:118", // forgiveness and mercy
  "17:80", // entering and leaving with truth
  "2:201", // good in both worlds
  "3:8", // steadfast hearts
  "59:10", // for other believers
  "2:156", // loss: inna lillahi wa inna ilayhi raji'un
  "20:114", // knowledge: rabbi zidni ilman
  "17:24", // parents
  "25:74", // family
  "3:173", // anxiety: hasbunallahu wa ni'mal wakil
  "43:13", "43:14", // travel
  "18:1", "18:2", "18:3", "18:4", "18:5", "18:6", "18:7", "18:8", "18:9", "18:10", // al-Kahf, first 10
  "2:255", // Ayat al-Kursi
  "2:285", "2:286", // last two ayahs of al-Baqarah
  "14:37", // Ibrahim leaving his family
  "12:64", "12:83", "12:86", // Yaqub
  "3:190", "3:191", "3:192", "3:193", "3:194", "3:195", "3:196", "3:197", "3:198", "3:199", "3:200", // Ali Imran, last ten
];

const BASMALA = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
const API = "https://api.alquran.cloud/v1";
const TRANSLATIONS = [
  "ru.kuliev",
  "ru.osmanov",
  "ru.porokhova",
  "ru.abuadel",
  "ru.krachkovsky",
];
const EDITIONS = ["quran-uthmani", ...TRANSLATIONS].join(",");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (attempt === 3) throw err;
      await sleep(800 * (attempt + 1));
    }
  }
}

function pickAyah(editions, surahNumber) {
  const ar = editions.find((e) => e.edition.identifier === "quran-uthmani");
  if (!ar) throw new Error("Missing Arabic edition");
  let tokens = ar.text.trim().split(/\s+/);
  // alquran.cloud prepends the basmala to the first ayah of every surah,
  // except Al-Fatiha where it is ayah 1 itself.
  if (
    surahNumber !== 1 &&
    ar.numberInSurah === 1 &&
    tokens.length > 4 &&
    tokens[0].includes("سْمِ")
  ) {
    tokens = tokens.slice(4);
  }
  const translations = {};
  for (const id of TRANSLATIONS) {
    const edition = editions.find((e) => e.edition.identifier === id);
    if (!edition) throw new Error("Missing translation " + id);
    translations[id.replace("ru.", "")] = edition.text.trim();
  }
  return {
    surah: surahNumber,
    ayah: ar.numberInSurah,
    audioNumber: ar.number,
    ar: tokens.join(" "),
    translations,
  };
}

const out = { surahs: [], duas: [] };

for (const n of SURAHS) {
  const data = await getJson(`${API}/surah/${n}/editions/${EDITIONS}`);
  const editions = data.data;
  out.surahs.push({
    number: n,
    name: editions[0].englishName,
    arName: editions[0].name,
    ayahs: editions[0].ayahs.map((_, i) =>
      pickAyah(
        editions.map((ed) => Object.assign({}, ed.ayahs[i], { edition: ed.edition })),
        n
      )
    ),
  });
  console.log(`surah ${n} ok`);
  await sleep(300);
}

for (const key of DUAS) {
  const data = await getJson(`${API}/ayah/${key}/editions/${EDITIONS}`);
  out.duas.push(pickAyah(data.data, data.data[0].surah.number));
  console.log(`ayah ${key} ok`);
  await sleep(300);
}

mkdirSync("tools", { recursive: true });
writeFileSync("tools/raw.json", JSON.stringify(out, null, 2), "utf8");
console.log("written tools/raw.json");
