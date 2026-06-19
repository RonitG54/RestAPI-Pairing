// ---- 1. Configuration ----------------------------------------------------

const GOOGLE_FONTS_API_KEY = "AIzaSyAOB2IYojuaw5PcaCnewLjCLtI6jAJFwg4";

const FONTS_LIST_URL =
  `https://www.googleapis.com/webfonts/v1/webfonts?key=${GOOGLE_FONTS_API_KEY}&sort=popularity`;

// ---- 2. Mood definitions --------------------------------------------------
// Accent color fills a solid block behind each glyph (the bold
// graphic move) and the selected chip. inkOnAccent keeps the glyph
// text readable against that fill.

const MOODS = [
  { id: "calm",      label: "Calm",      accent: "#3FA66B", inkOnAccent: "#0E0E12", headingCategory: "serif",       bodyCategory: "sans-serif" },
  { id: "energetic", label: "Energetic", accent: "#FF6A1F", inkOnAccent: "#0E0E12", headingCategory: "display",     bodyCategory: "sans-serif" },
  { id: "focused",   label: "Focused",   accent: "#3D6BFF", inkOnAccent: "#F5F3EE", headingCategory: "sans-serif",  bodyCategory: "monospace" },
  { id: "playful",   label: "Playful",   accent: "#FF3D8E", inkOnAccent: "#0E0E12", headingCategory: "handwriting", bodyCategory: "sans-serif" },
  { id: "moody",     label: "Moody",     accent: "#8E6FFF", inkOnAccent: "#0E0E12", headingCategory: "display",     bodyCategory: "serif" },
  { id: "cozy",      label: "Cozy",      accent: "#E0A832", inkOnAccent: "#0E0E12", headingCategory: "serif",       bodyCategory: "serif" },
];

// ---- 3. State -------------------------------------------------------------

let allFonts = [];
let fontsLoaded = false;
let currentMood = null;
let currentPairing = null; // { heading, body }

// ---- 4. DOM references -----------------------------------------------------

const moodGrid       = document.getElementById("moodGrid");
const statusMessage  = document.getElementById("statusMessage");
const resultsSection = document.getElementById("resultsSection");
const typeInputRow   = document.getElementById("typeInputRow");
const customText     = document.getElementById("customText");
const rerollBtn      = document.getElementById("rerollBtn");

const boxes = {
  heading: {
    familyTag: document.getElementById("familyNameA"),
    glyph: document.getElementById("glyphA"),
    sample: document.getElementById("sampleA"),
    meta: document.getElementById("metaA"),
  },
  body: {
    familyTag: document.getElementById("familyNameB"),
    glyph: document.getElementById("glyphB"),
    sample: document.getElementById("sampleB"),
    meta: document.getElementById("metaB"),
  },
};

const DEFAULT_SAMPLE = "Type something to preview";

// ---- 5. Build mood chips ----------------------------------------------------

function buildMoodChips() {
  MOODS.forEach((mood) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "mood-chip";
    chip.dataset.moodId = mood.id;
    chip.style.setProperty("--mood-color", mood.accent);
    chip.innerHTML = `<span class="dot"></span>${mood.label}`;
    chip.addEventListener("click", () => handleMoodClick(mood));
    moodGrid.appendChild(chip);
  });
}

function markSelectedMood(moodId) {
  document.querySelectorAll(".mood-chip").forEach((chip) => {
    chip.classList.toggle("is-selected", chip.dataset.moodId === moodId);
  });
}

// ---- 6. Status helper -----------------------------------------------------

function setStatus(message, isError) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("is-error", Boolean(isError));
  if (isError) console.error("[Pairing]", message);
}

// ---- 7. Fetch the font catalog (the one REST API call) ----------------------

async function ensureFontsLoaded() {
  if (fontsLoaded) return true;

  if (!GOOGLE_FONTS_API_KEY || GOOGLE_FONTS_API_KEY === "YOUR_API_KEY_HERE") {
    setStatus(
      "No API key set. Open js/script.js and paste your Google Fonts API key into GOOGLE_FONTS_API_KEY.",
      true
    );
    return false;
  }

  setStatus("Loading fonts\u2026", false);

  try {
    const response = await fetch(FONTS_LIST_URL);

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`API responded ${response.status}: ${body.slice(0, 200)}`);
    }

    const data = await response.json();

    if (!data.items || !Array.isArray(data.items)) {
      throw new Error("Unexpected response shape: no items array.");
    }

    allFonts = data.items;
    fontsLoaded = true;
    return true;
  } catch (err) {
    setStatus("Couldn't load fonts. Check the console (F12) for details.", true);
    console.error("[Pairing] Fetch error:", err);
    return false;
  }
}

// ---- 8. Pick a pairing for a mood -------------------------------------------

function randomFromCategory(category, excludeFamily) {
  const pool = allFonts.filter(
    (f) => f.category === category && f.family !== excludeFamily
  );
  if (pool.length === 0) return null;
  const top = pool.slice(0, Math.min(30, pool.length));
  return top[Math.floor(Math.random() * top.length)];
}

function buildPairingForMood(mood) {
  const heading = randomFromCategory(mood.headingCategory, null);
  if (!heading) return null;
  const body = randomFromCategory(mood.bodyCategory, heading.family);
  if (!body) return null;
  return { heading, body };
}

// ---- 9. Load a font's real files via Google's CSS endpoint -------------------

function injectFontLink(familyName) {
  const linkId = "gf-" + familyName.replace(/\s+/g, "-");
  if (document.getElementById(linkId)) return;

  const link = document.createElement("link");
  link.id = linkId;
  link.rel = "stylesheet";
  link.href =
    "https://fonts.googleapis.com/css2?family=" +
    encodeURIComponent(familyName).replace(/%20/g, "+") +
    ":wght@400;500;600&display=swap";
  document.head.appendChild(link);
}

// ---- 10. Render the pairing into the two specimen boxes ----------------------

function renderPairing(pairing) {
  currentPairing = pairing;

  injectFontLink(pairing.heading.family);
  injectFontLink(pairing.body.family);

  applyToBox(boxes.heading, pairing.heading);
  applyToBox(boxes.body, pairing.body);

  resultsSection.hidden = false;
  typeInputRow.hidden = false;
}

function applyToBox(box, fontData) {
  box.glyph.classList.add("fading");
  box.sample.classList.add("fading");

  setTimeout(() => {
    const fontFamily = `"${fontData.family}", sans-serif`;
    box.glyph.style.fontFamily = fontFamily;
    box.sample.style.fontFamily = fontFamily;

    box.familyTag.textContent = fontData.family;
    const styleCount = (fontData.variants || []).length;
    const styleWord = styleCount === 1 ? "style" : "styles";
    box.meta.textContent = `${fontData.category} \u00B7 ${styleCount} ${styleWord}`;

    applyCustomTextToBox(box);

    box.glyph.classList.remove("fading");
    box.sample.classList.remove("fading");
  }, 110);
}

function applyCustomTextToBox(box) {
  const text = customText.value.trim();
  box.sample.textContent = text || DEFAULT_SAMPLE;
}

customText.addEventListener("input", () => {
  applyCustomTextToBox(boxes.heading);
  applyCustomTextToBox(boxes.body);
});

// ---- 11. Mood click + reroll -------------------------------------------------

async function handleMoodClick(mood) {
  currentMood = mood;
  markSelectedMood(mood.id);
  document.documentElement.style.setProperty("--mood-color", mood.accent);
  document.documentElement.style.setProperty("--accent", mood.accent);
  document.documentElement.style.setProperty("--accent-ink", mood.inkOnAccent);

  const ready = await ensureFontsLoaded();
  if (!ready) return;

  const pairing = buildPairingForMood(mood);
  if (!pairing) {
    setStatus(`No fonts found for "${mood.label}". Try another mood.`, true);
    return;
  }

  renderPairing(pairing);
  setStatus("", false);
}

rerollBtn.addEventListener("click", async () => {
  if (!currentMood) return;
  const pairing = buildPairingForMood(currentMood);
  if (!pairing) return;
  renderPairing(pairing);
});

// ---- 12. Init -------------------------------------------------------------

buildMoodChips();