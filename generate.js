import fs from "node:fs";
import path from "node:path";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const UNSPLASH_ACCESS_KEY = process.env.UNSPLASH_ACCESS_KEY;
const GEMINI_MODEL = "gemini-3.8-flash";

// Helper: Call Gemini API with safe JSON parsing + auto-retry
async function askGeminiJSON(prompt, retries = 3) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

  for (let attempt = 1; attempt <= retries; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json"
        }
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      if (res.status === 503 && attempt < retries) {
        console.log(`Gemini 503 high demand. Waiting 10s before retry ${attempt + 1}/${retries}...`);
        await new Promise((r) => setTimeout(r, 10000));
        continue;
      }
      throw new Error(`Gemini API Error: ${res.status} ${errText}`);
    }

    const data = await res.json();
    let text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("Empty response from Gemini API");

    // Clean markdown code fences if present and isolate the outer JSON object
    text = text.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start !== -1 && end !== -1) {
      text = text.slice(start, end + 1);
    }

    try {
      return JSON.parse(text);
    } catch (parseErr) {
      if (attempt < retries) {
        console.log(`Invalid JSON from Gemini (${parseErr.message}). Retrying ${attempt + 1}/${retries}...`);
        await new Promise((r) => setTimeout(r, 5000));
        continue;
      }
      throw parseErr;
    }
  }
}


// Helper: Fetch real HD photos from Unsplash API
async function fetchImages(keywords) {
  if (!UNSPLASH_ACCESS_KEY) return [];
  const urls = [];

  for (const query of keywords.slice(0, 3)) {
    const res = await fetch(
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=1&orientation=landscape`,
      { headers: { Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}` } }
    );

    if (res.ok) {
      const data = await res.json();
      const photo = data.results?.[0];
      if (photo?.urls?.regular) {
        urls.push({
          keyword: query,
          url: photo.urls.regular,
          photographer: photo.user?.name || "Unsplash"
        });
      }
    } else {
      console.warn(`Unsplash search failed for "${query}": ${res.status}`);
    }
  }
  return urls;
}

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

async function run() {
  const categoriesPath = "./data/categories.json";
  const historyPath = "./data/history.json";
  const memoryPath = "./data/design-memory.json";

  const categories = JSON.parse(fs.readFileSync(categoriesPath, "utf8"));
  const history = JSON.parse(fs.readFileSync(historyPath, "utf8"));
  const designMemory = JSON.parse(fs.readFileSync(memoryPath, "utf8"));

  // 1. Occasionally invent and save a brand-new category (20% chance each run)
  if (Math.random() < 0.2) {
    const newCat = await askGeminiJSON(`
      Look at this list of website categories: ${JSON.stringify(categories)}.
      Invent 1 fresh, specific, realistic website category NOT in this list.
      Return strictly JSON: { "category": "New Category Name" }
    `);
    if (newCat.category && !categories.includes(newCat.category)) {
      categories.push(newCat.category);
      fs.writeFileSync(categoriesPath, JSON.stringify(categories, null, 2));
      console.log(`Added new category: ${newCat.category}`);
    }
  }

  // Pick a category not used in the last 5 designs
  const recentCategories = history.slice(-5).map((item) => item.category);
  const availableCategories = categories.filter((c) => !recentCategories.includes(c));
  const chosenCategory =
    availableCategories[Math.floor(Math.random() * availableCategories.length)] ||
    categories[Math.floor(Math.random() * categories.length)];

  console.log(`Today's category: ${chosenCategory}`);

  // 2. CALL 1 — Creative Director designs the blueprint from scratch
  const brief = await askGeminiJSON(`
    You are an award-winning UI/UX Creative Director.
    Design a completely original, Figma-community-level website concept for: "${chosenCategory}".

    STRICT RULES:
    - Do NOT repeat any color vibes, layout styles, or effects from these recent designs:
      ${JSON.stringify(history.slice(-10))}
    - Apply all lessons learned from past critiques:
      ${JSON.stringify(designMemory.slice(-15))}

    Return strictly JSON:
    {
      "brandName": "Short catchy brand name",
      "category": "${chosenCategory}",
      "aesthetic": "Specific style (e.g., Swiss Brutalist Editorial, Luxury Dark Glassmorphism, Warm Organic Minimalism, Bento Kinetic UI)",
      "layoutTwist": "Specific unique layout structure (e.g., Asymmetric split hero with vertical rotated label, Horizontal scroll showcase, Floating editorial grid)",
      "colors": {
        "background": "#hex",
        "surface": "#hex",
        "text": "#hex",
        "accent": "#hex"
      },
      "fonts": {
        "heading": "Google Font name",
        "body": "Google Font name"
      },
      "signatureEffect": "One distinct, modern CSS/JS effect (e.g., magnetic cursor button, clip-path scroll reveal, 3D tilt glass card with glare, kinetic text marquee)",
      "effectSummary": "1-2 short, clear sentences explaining what this effect does and how it works.",
      "imageKeywords": ["2-word photo query 1", "2-word photo query 2", "2-word photo query 3"]
    }
  `);

  // 3. Fetch real HD images from Unsplash
  const images = await fetchImages(brief.imageKeywords);
  console.log(`Fetched ${images.length} images from Unsplash.`);

  // 4. CALL 2 — Frontend Developer writes the first draft (separate files)
  const draft = await askGeminiJSON(`
    You are a senior frontend developer. Build a responsive, premium website design using this exact Creative Brief:
    ${JSON.stringify(brief)}

    Use ONLY these real image URLs in <img> tags (with object-fit: cover):
    ${JSON.stringify(images)}

    Requirements:
    - Separate files: index.html, style.css, script.js.
    - Link them properly in index.html with <link rel="stylesheet" href="style.css"> and <script src="script.js" defer></script>.
    - Load the specified Google Fonts in index.html.
    - Implement the signatureEffect cleanly in style.css and script.js.
    - Keep website copy minimal, punchy, and realistic.
    - Add a subtle, collapsible floating "Effect Info" badge in the bottom-right corner showing signatureEffect and effectSummary.

    Return strictly JSON:
    {
      "html": "Full index.html content",
      "css": "Full style.css content",
      "js": "Full script.js content"
    }
  `);

  // 5. CALL 3 — Art Director Self-Critique & Upgrade (Daily Improvement Loop)
  const upgraded = await askGeminiJSON(`
    You are a ruthless Design Director reviewing a frontend draft for "${brief.brandName}" (${brief.aesthetic}).
    Inspect this draft code:
    ${JSON.stringify(draft)}

    Check for anything that feels like a generic AI template:
    - Weak visual hierarchy or boring font sizing
    - Flat, lifeless cards or cramped padding
    - Stiff or subtle-to-invisible animations/effects
    - Poor mobile responsiveness or broken image aspect ratios

    Upgrade the HTML, CSS, and JS directly to make the design feel genuinely crafted, bold, smooth, and memorable—keeping all Unsplash image URLs and the Effect Info badge intact.
    Also provide ONE concise, reusable "lessonLearned" that tomorrow's agent should remember to keep improving its designs.

    Return strictly JSON:
    {
      "html": "Upgraded index.html content",
      "css": "Upgraded style.css content",
      "js": "Upgraded script.js content",
      "lessonLearned": "One crisp, specific UI/UX or CSS/JS improvement rule for future designs."
    }
  `);

  // 6. Save all 4 files into today's design folder
  const today = new Date().toISOString().split("T")[0];
  const folderName = `${today}-${slugify(brief.brandName)}`;
  const targetDir = path.join("./designs", folderName);

  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, "index.html"), upgraded.html);
  fs.writeFileSync(path.join(targetDir, "style.css"), upgraded.css);
  fs.writeFileSync(path.join(targetDir, "script.js"), upgraded.js);
  fs.writeFileSync(
    path.join(targetDir, "info.json"),
    JSON.stringify(
      { date: today, folder: folderName, ...brief, images, lessonLearned: upgraded.lessonLearned },
      null,
      2
    )
  );

  // 7. Update history.json & design-memory.json
  history.push({
    date: today,
    folder: folderName,
    brandName: brief.brandName,
    category: brief.category,
    aesthetic: brief.aesthetic,
    layoutTwist: brief.layoutTwist,
    accentColor: brief.colors.accent,
    signatureEffect: brief.signatureEffect,
    effectSummary: brief.effectSummary
  });
  fs.writeFileSync(historyPath, JSON.stringify(history, null, 2));

  if (upgraded.lessonLearned && !designMemory.includes(upgraded.lessonLearned)) {
    designMemory.push(upgraded.lessonLearned);
    fs.writeFileSync(memoryPath, JSON.stringify(designMemory, null, 2));
    console.log(`New lesson saved: ${upgraded.lessonLearned}`);
  }

  console.log(`Success! Saved upgraded design to ${targetDir}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
