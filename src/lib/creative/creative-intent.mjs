// High-confidence creation phrases for common Indian-language scripts and
// Kannada/Hindi transliteration. These patterns identify explicit commands;
// they deliberately do not treat general questions about AI or image/video
// generation as requests to invoke a provider.
const MULTILINGUAL_IMAGE_CREATE = [
  /(?:ಚಿತ್ರ\s*(?:ವನ್ನು)?\s*(?:ರಚಿಸು|ರಚಿಸಿ|ಮಾಡಿ|ಬಿಡಿಸಿ)|ಚಿತ್ರ\s*ಮಾಡು)/u,
  /(?:तस्वीर|चित्र|छवि)\s*(?:बनाओ|बनाइए|बनाएं|बना दो|तैयार करो)/u,
  /(?:படம்|புகைப்படம்)\s*(?:உருவாக்கு|உருவாக்குங்கள்|செய்|வரையு)/u,
  /(?:చిత్రం|బొమ్మ)\s*(?:సృష్టించు|చేయి|గీయి|తయారు చేయి)/u,
  /(?:ചിത്രം|പടം)\s*(?:സൃഷ്ടിക്കൂ|ഉണ്ടാക്കൂ|വരയ്ക്കൂ)/u,
  /\b(?:ondoru\s+)?(?:image|photo|picture)\s+(?:create|generate|draw)\s+maadu\b|\b(?:image|photo|picture)\s+maadi\b/i,
  /\b(?:ek|acchi|sundar)\s+(?:image|photo|tasveer)\s+(?:banao|bana do)\b/i,
];
const MULTILINGUAL_VIDEO_CREATE = [
  /(?:ವೀಡಿಯೊ|ವಿಡಿಯೋ)\s*(?:ರಚಿಸು|ರಚಿಸಿ|ಮಾಡಿ|ತಯಾರಿಸು|ಮಾಡು)/u,
  /(?:वीडियो|चलचित्र)\s*(?:बनाओ|बनाइए|बनाएं|तैयार करो)/u,
  /(?:வீடியோ|காணொளி)\s*(?:உருவாக்கு|உருவாக்குங்கள்|செய்)/u,
  /(?:వీడియో)\s*(?:సృష్టించు|చేయి|తయారు చేయి)/u,
  /(?:വീഡിയോ)\s*(?:സൃഷ്ടിക്കൂ|ഉണ്ടാക്കൂ)/u,
  /\bvideo\s+(?:create|generate|make)\s+maadu\b|\bvideo\s+maadi\b/i,
  /\b(?:ek|chhota|accha)\s+video\s+(?:banao|bana do)\b/i,
];

function matchesAny(text, patterns) {
  return patterns.some((pattern) => pattern.test(text));
}

// Questions in these scripts should stay in the assistant's explanatory path,
// even when they contain creation verbs. Keep this conservative and explicit.
function isMultilingualHowToQuestion(text) {
  return /(?:ಹೇಗೆ|ಏಕೆ|ಯಾವಾಗ|ಏನು)|(?:कैसे|क्यों|कब|क्या)|(?:எப்படி|ஏன்|எவ்வாறு)|(?:ఎలా|ఎందుకు|ఎప్పుడు)|(?:എങ്ങനെ|എന്തുകൊണ്ട്|എപ്പോൾ)/u.test(text);
}

export function isVideoGenerationRequest(value) {
  const text = String(value || "").trim();
  if (!text || /^(?:how|why|when|where|what|which|who)\b/i.test(text) || isMultilingualHowToQuestion(text)) return false;
  if (matchesAny(text, MULTILINGUAL_VIDEO_CREATE)) return true;
  if (/\b(?:animate|turn|convert)\b[\s\S]{0,70}\b(?:this|the attached|my)\b[\s\S]{0,45}\b(?:image|photo|picture)\b/i.test(text)) return true;
  return /\b(?:generate|create|make|produce|animate|render)\b[\s\S]{0,100}\b(?:video|clip|animation|film)\b/i.test(text) ||
    /\b(?:video|clip|animation)\b[\s\S]{0,80}\b(?:of|showing|where)\b/i.test(text);
}

export function isImageGenerationRequest(value) {
  const text = String(value || "").trim();
  if (!text || isMultilingualHowToQuestion(text)) return false;
  if (matchesAny(text, MULTILINGUAL_IMAGE_CREATE)) return true;

  if (/\b(?:generate|create|draw|paint|illustrate|render|make)\b[\s\S]{0,100}\b(?:shiva|mahadev|mahadeva|shankar|hanuman|anjaneya|maruti|ganesha|ganapati|vinayaka|krishna|rama|ram)\b/i.test(text)) return true;
  if (/\b(?:generate|create|draw|paint|illustrate|render|make)\b[\s\S]{0,180}\b(?:image|picture|illustration|artwork|portrait|wallpaper|logo|poster|cover|banner|icon|thumbnail|scene|landscape|cityscape|character|diagram)\b/i.test(text)) return true;
  if (/\b(?:show me|visuali[sz]e|turn this into|text[- ]to[- ]image)\b/i.test(text) && /\b(?:image|picture|art|illustration|render|visual)\b/i.test(text)) return true;
  if (/\b(?:please|can you|could you|i want|i need)\b[\s\S]{0,120}\b(?:generate|create|draw|paint|illustrate|render|make)\b/i.test(text) && /\b(?:image|picture|art|visual|logo|poster|wallpaper)\b/i.test(text)) return true;

  const visualMarkers = [
    /\b(?:photorealistic|ultra[- ]realistic)\b/i,
    /\b(?:cinematic|wide[- ]shot|close[- ]up|wide[- ]angle)\b/i,
    /\b(?:volumetric lighting|depth of field|anamorphic|ray tracing)\b/i,
    /\b(?:8k|4k|high[- ]detail|ultra[- ]detailed)\b/i,
    /\b(?:negative prompt|aspect ratio|text[- ]to[- ]image)\b/i,
    /\b(?:bioluminescent|neon lighting|dramatic lighting|realistic reflections)\b/i,
  ];
  const markerCount = visualMarkers.filter((pattern) => pattern.test(text)).length;
  const hasVisualSubject = /\b(?:city|metropolis|landscape|ocean|underwater|space station|planet|portrait|character|architecture|skyscraper|forest|mountain|vehicle|spaceship|animal|interior|exterior|scene|coral|submarine|building)\b/i.test(text);
  return text.length >= 100 && markerCount >= 2 && hasVisualSubject;
}

export function isImageEditRequest(value) {
  const text = String(value || "").trim();
  if (!text) return false;

  // This classifier is called only when a reference image is already attached
  // or selected. Short enhancement commands must invoke the image editor.
  if (/^(?:please\s+)?(?:enhance|improve|upscale|restore|retouch|sharpen|clean\s*up)(?:\s+(?:this|the|my)?\s*(?:image|photo|picture))?[.!]?$/i.test(text)) return true;
  if (/\b(?:enhance|improve|upscale|restore|retouch|clean\s*up)\b[\s\S]{0,70}\b(?:image|photo|picture|it|this|attached)\b/i.test(text)) return true;
  if (/\b(?:make\s+(?:this|it)\s+better|make\s+(?:this|the)\s+(?:image|photo|picture)\s+clearer|fix\s+(?:this|the)\s+(?:image|photo|picture))\b/i.test(text)) return true;

  const visualTarget = /\b(?:background|foreground|lighting|light|shadow|color|colour|sky|moon|sun|clouds?|mountains?|stars?|water|ocean|hair|clothes|outfit|face|eyes|skin|object|person|subject|trident|gada|jewelry|ornaments?|composition|framing|camera|texture|style)\b/i;
  const editAction = /\b(?:change|replace|remove|add|adjust|edit|modify|transform|put|move|brighten|darken|blur|sharpen|crop|recolor|restyle)\b/i;
  return (editAction.test(text) && visualTarget.test(text)) ||
    /\bmake\b[\s\S]{0,35}\b(?:it|(?:the\s+)?background|(?:the\s+)?lighting|(?:the\s+)?colors?|(?:the\s+)?sky)\b[\s\S]{0,35}\b(?:cinematic|realistic|bright|brighter|dark|darker|detailed|vibrant|dramatic|colorful|minimal|soft|warm|cool)\b/i.test(text) ||
    /\b(?:more|less)\s+(?:cinematic|realistic|bright|dark|detailed|vibrant|dramatic|colorful|minimal|soft|warm|cool)\b/i.test(text);
}
