import test from "node:test";
import assert from "node:assert/strict";
import { buildImagePrompt, buildImageEditPrompt, buildVideoPrompt, getCreativeProviderStatus } from "./creative-director.mjs";

test("masterpiece image direction adds composition, lighting, and detail guidance", () => {
  const prompt = buildImagePrompt("A glass perfume bottle on black marble", "masterpiece");
  assert.match(prompt, /visual hierarchy/i);
  assert.match(prompt, /tactile material detail/i);
  assert.match(prompt, /Treat the user prompt as a specification/i);
});

test("explicit photo prompts receive photographic optics and natural-surface guidance", () => {
  const prompt = buildImagePrompt("A natural-light editorial photograph of a man standing beside a vintage motorcycle", "masterpiece");
  assert.match(prompt, /believable photograph, not an illustration/i);
  assert.match(prompt, /plausible photographic perspective/i);
  assert.match(prompt, /natural skin texture/i);
  assert.match(prompt, /do not add cinematic haze/i);
  assert.match(prompt, /vintage motorcycle/i);
});

test("photo category directions protect portrait identity, fashion construction and product design", () => {
  const portrait = buildImagePrompt("A photorealistic portrait photo of a woman, preserve her identity", "masterpiece");
  assert.match(portrait, /PORTRAIT PHOTOGRAPHY/i);
  assert.match(portrait, /facial proportions, age cues/i);
  const fashion = buildImagePrompt("Editorial fashion photography of a model wearing a red silk sari", "masterpiece");
  assert.match(fashion, /FASHION PHOTOGRAPHY/i);
  assert.match(fashion, /garment design, silhouette, cut/i);
  const portraitFashion = buildImagePrompt("A photorealistic portrait photo in an editorial fashion campaign, wearing a tailored black suit", "masterpiece");
  assert.match(portraitFashion, /PORTRAIT PHOTOGRAPHY/i);
  assert.match(portraitFashion, /FASHION PHOTOGRAPHY/i);
  const product = buildImagePrompt("A studio product photograph of a perfume bottle", "masterpiece");
  assert.match(product, /PRODUCT PHOTOGRAPHY/i);
  assert.match(product, /exact product silhouette/i);
});

test("food, architecture and landscape photo directions stay tied to explicit photography requests", () => {
  const food = buildImagePrompt("A realistic food photograph of masala dosa on a plate", "masterpiece");
  assert.match(food, /FOOD PHOTOGRAPHY/i);
  assert.match(food, /named dish/i);
  const interior = buildImagePrompt("Architectural photography of a modern living room", "masterpiece");
  assert.match(interior, /ARCHITECTURE AND INTERIOR PHOTOGRAPHY/i);
  assert.match(interior, /straight, structurally plausible lines/i);
  const landscape = buildImagePrompt("A photorealistic landscape photograph of the Western Ghats", "masterpiece");
  assert.match(landscape, /LANDSCAPE PHOTOGRAPHY/i);
  assert.match(landscape, /requested geography, season/i);
  const illustration = buildImagePrompt("A watercolor illustration of a mountain landscape", "masterpiece");
  assert.doesNotMatch(illustration, /LANDSCAPE PHOTOGRAPHY/i);
});

test("photographic direction does not override explicitly requested illustration styles", () => {
  const illustration = buildImagePrompt("A hand-painted watercolor portrait with soft paper texture", "masterpiece");
  assert.doesNotMatch(illustration, /PHOTOGRAPHIC BRIEF/i);
  assert.match(illustration, /Match the requested medium/i);
});

test("standard image direction stays minimal and unknown quality is rejected", () => {
  assert.equal(buildImagePrompt("A portrait", "standard"), "A portrait");
  assert.equal(buildImagePrompt("A portrait", "unknown"), null);
});

test("Naruto requests receive concise anime-specific direction without generic masterpiece prompt bloat", () => {
  const prompt = buildImagePrompt("Generate an image of Naruto Anime", "masterpiece");
  assert.match(prompt, /Naruto Uzumaki/i);
  assert.match(prompt, /spiky blond hair/i);
  assert.match(prompt, /three whisker-like marks/i);
  assert.match(prompt, /Leaf Village forehead protector/i);
  assert.match(prompt, /Japanese anime illustration/i);
  assert.doesNotMatch(prompt, /portfolio-worthy hero image/i);
  assert.doesNotMatch(prompt, /Faces, hands, fingers/i);
});

test("Ardhanarishvara gets a dedicated unified-form direction before standalone Shiva matching", () => {
  const prompt = buildImagePrompt("A hyper-realistic portrait of Ardhanarishvara, the divine half-male / half-female form of Shiva and Parvati", "masterpiece");
  assert.match(prompt, /one unified divine being/i);
  assert.match(prompt, /not two people standing together/i);
  assert.match(prompt, /VIEWER-LEFT HALF — Parvati/i);
  assert.match(prompt, /VIEWER-RIGHT HALF — Shiva/i);
  assert.match(prompt, /one face with two complementary halves/i);
  assert.match(prompt, /vertical division runs from the crown/i);
  assert.doesNotMatch(prompt, /not a generic saint/i);
  assert.doesNotMatch(prompt, /Depict Lord Shiva \(Mahadev\) unmistakably/);
});

test("Ardhanarishvara prompt keeps natural detail while honoring requested framing", () => {
  const portrait = buildImagePrompt("Ardhanarishvara, one combined form of Shiva and Parvati, vertical portrait", "masterpiece");
  assert.match(portrait, /realistic skin pores/i);
  assert.match(portrait, /favor a balanced vertical devotional portrait/i);
  assert.match(portrait, /avoid plastic skin/i);
  assert.match(portrait, /no duplicate features/i);

  const widescreen = buildImagePrompt("Ardhanarishvara, one combined form of Shiva and Parvati, widescreen 16:9 landscape", "masterpiece");
  assert.match(widescreen, /explicitly requested orientation, aspect ratio and framing/i);
  assert.match(widescreen, /never force a portrait crop when landscape or widescreen was requested/i);
  assert.doesNotMatch(widescreen, /vertical 3:4 portrait/i);
});

test("recognizes sacred subjects written in Kannada, Tamil and Telugu scripts", () => {
  const kannadaShiva = buildImagePrompt("ಶಿವನ ಸುಂದರ ಚಿತ್ರ", "masterpiece");
  assert.match(kannadaShiva, /Depict Lord Shiva \(Mahadev\) unmistakably/i);

  const tamilHanuman = buildImagePrompt("அனுமன் திருவுருவம்", "masterpiece");
  assert.match(tamilHanuman, /monkey-faced deity/i);

  const teluguGanesha = buildImagePrompt("గణేశుడు", "masterpiece");
  assert.match(teluguGanesha, /elephant-headed Hindu deity/i);

  const kannadaArdhanarishvara = buildImagePrompt("ಅರ್ಧನಾರೀಶ್ವರನ ದಿವ್ಯ ರೂಪ", "masterpiece");
  assert.match(kannadaArdhanarishvara, /one unified divine being/i);
  assert.match(kannadaArdhanarishvara, /VIEWER-LEFT HALF — Parvati/i);
});

test("standalone Shiva still receives the original Shiva-specific direction", () => {
  const prompt = buildImagePrompt("A portrait of Lord Shiva", "masterpiece");
  assert.match(prompt, /Depict Lord Shiva \(Mahadev\) unmistakably/i);
  assert.match(prompt, /tripundra ash stripes/i);
});

test("cinematic video direction adds camera, continuity, and motion guidance", () => {
  const prompt = buildVideoPrompt("A lone astronaut walks across a red desert");
  assert.match(prompt, /motivated camera movement/i);
  assert.match(prompt, /spatial continuity/i);
  assert.match(prompt, /flicker/i);
});

test("video director presets are validated and none preserves the original prompt", () => {
  assert.equal(buildVideoPrompt("A scene", "none"), "A scene");
  assert.equal(buildVideoPrompt("A scene", "unknown"), null);
  assert.match(buildVideoPrompt("A bottle", "commercial"), /premium/i);
});

test("provider registry reports configuration without exposing credentials", () => {
  const status = getCreativeProviderStatus({
    CLOUDFLARE_ACCOUNT_ID: "account",
    CLOUDFLARE_API_TOKEN: "secret",
    ELEVENLABS_API_KEY: "voice-secret",
  });
  assert.equal(status.find((item) => item.id === "cloudflare").configured, true);
  assert.equal(status.find((item) => item.id === "elevenlabs").configured, true);
  assert.equal(status.find((item) => item.id === "higgsfield").configured, false);
  assert.equal(JSON.stringify(status).includes("secret"), false);
});

test("reference image edit prompt preserves original sacred subject identity", () => {
  const prompt = buildImageEditPrompt(
    "Generate Lord Shiva with a crescent moon, Ganga, tripundra and trident",
    "Make the background cinematic"
  );
  assert.match(prompt, /Original image brief: Generate Lord Shiva/i);
  assert.match(prompt, /Requested refinement: Make the background cinematic/i);
  assert.match(prompt, /Preserve the exact main subject, identity, face, anatomy, pose/i);
  assert.match(prompt, /Lord Shiva \(Mahadev\) unmistakably/i);
});

test("reference image edit prompt rejects empty instructions", () => {
  assert.equal(buildImageEditPrompt("A portrait", " "), null);
});

test("masterpiece direction protects explicit subject and composition constraints for every image", () => {
  const prompt = buildImagePrompt("A red bicycle, exactly three yellow balloons, subject on the left, in Kannada", "masterpiece");
  assert.match(prompt, /Treat the user prompt as a specification/i);
  assert.match(prompt, /exact requested subject identity/i);
  assert.match(prompt, /number of subjects and objects/i);
  assert.match(prompt, /left\/right placement/i);
  assert.match(prompt, /language it was written in/i);
  assert.match(prompt, /never invent text/i);
});

test("recognizes sacred subjects written in Hindi, Bengali and Gujarati scripts", () => {
  const hindiShiva = buildImagePrompt("शिव का दिव्य रूप", "masterpiece");
  assert.match(hindiShiva, /Depict Lord Shiva \(Mahadev\) unmistakably/i);

  const hindiArdhanarishvara = buildImagePrompt("अर्धनारीश्वर", "masterpiece");
  assert.match(hindiArdhanarishvara, /one unified divine being/i);

  const bengaliHanuman = buildImagePrompt("হনুমান", "masterpiece");
  assert.match(bengaliHanuman, /monkey-faced deity/i);

  const bengaliGanesha = buildImagePrompt("গণেশ", "masterpiece");
  assert.match(bengaliGanesha, /elephant-headed Hindu deity/i);

  const gujaratiKrishna = buildImagePrompt("શ્રીકૃષ્ણ", "masterpiece");
  assert.match(gujaratiKrishna, /peacock feather/i);

  const gujaratiRama = buildImagePrompt("શ્રીરામ", "masterpiece");
  assert.match(gujaratiRama, /traditional divine iconography/i);
});


test("recognizes common transliterated Shiva and Hanuman devotional names", () => {
  for (const name of ["Shiv ji", "Shivji", "Bholenath", "Mahakaal"]) {
    const prompt = buildImagePrompt("A devotional portrait of " + name, "masterpiece");
    assert.match(prompt, /Depict Lord Shiva \(Mahadev\) unmistakably/i, name);
    assert.match(prompt, /tripundra ash stripes/i, name);
  }
  for (const name of ["Bajrangbali", "Bajrang Bali", "Pavanputra", "Pawanputra", "Kesari Nandan"]) {
    const prompt = buildImagePrompt("A devotional portrait of " + name, "masterpiece");
    assert.match(prompt, /monkey-faced deity/i, name);
    assert.match(prompt, /gada \(mace\)/i, name);
  }
});


test("recognizes common transliterated names for Ganesha, Krishna and Rama", () => {
  for (const name of ["Ganesh", "Ganesha", "Ganpati", "Ganapati"]) {
    assert.match(buildImagePrompt("A devotional portrait of " + name, "masterpiece"), /elephant-headed Hindu deity/i, name);
  }
  for (const name of ["Ganpati", "Ganapati", "Gajanan", "Lambodara", "Vighnaharta"]) {
    const prompt = buildImagePrompt("A devotional portrait of " + name, "masterpiece");
    assert.match(prompt, /elephant-headed Hindu deity/i, name);
  }
  for (const name of ["Kanha", "Kanhaiya", "Govinda", "Gopal", "Madhav"]) {
    const prompt = buildImagePrompt("A devotional portrait of " + name, "masterpiece");
    assert.match(prompt, /peacock feather/i, name);
  }
  for (const name of ["Siyaram", "Raghav", "Raghava", "Raghunath", "Raghunatha"]) {
    const prompt = buildImagePrompt("A devotional portrait of " + name, "masterpiece");
    assert.match(prompt, /traditional divine iconography/i, name);
  }
});

test("transliterated deity matching uses whole words and avoids accidental substrings", () => {
  for (const ordinary of ["programming", "rambling", "shivering", "kanhaya-style typography"]) {
    const prompt = buildImagePrompt("A modern abstract poster about " + ordinary, "masterpiece");
    assert.doesNotMatch(prompt, /Depict Lord (?:Rama|Shiva|Krishna) unmistakably/i, ordinary);
    assert.doesNotMatch(prompt, /elephant-headed Hindu deity/i, ordinary);
  }
});


test("recognizes additional unambiguous devotional epithets across the five core deities", () => {
  for (const name of ["Shambhu", "Neelkanth", "Gangadhar", "Tryambaka", "Trilochana"]) {
    assert.match(buildImagePrompt("A devotional portrait of " + name, "masterpiece"), /Depict Lord Shiva \(Mahadev\) unmistakably/i, name);
  }
  for (const name of ["Sankat Mochan", "Ramdoot"]) {
    assert.match(buildImagePrompt("A devotional portrait of " + name, "masterpiece"), /monkey-faced deity/i, name);
  }
  for (const name of ["Ekadanta", "Vakratunda", "Siddhivinayak"]) {
    assert.match(buildImagePrompt("A devotional portrait of " + name, "masterpiece"), /elephant-headed Hindu deity/i, name);
  }
  for (const name of ["Murlidhar", "Damodar", "Vasudev", "Vasudeva"]) {
    assert.match(buildImagePrompt("A devotional portrait of " + name, "masterpiece"), /peacock feather/i, name);
  }
  for (const name of ["Maryada Purushottam", "Dasharath Nandan"]) {
    assert.match(buildImagePrompt("A devotional portrait of " + name, "masterpiece"), /traditional divine iconography/i, name);
  }
});
