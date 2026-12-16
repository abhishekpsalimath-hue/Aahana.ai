import test from "node:test";
import assert from "node:assert/strict";
import { isImageGenerationRequest, isImageEditRequest, isVideoGenerationRequest } from "./creative-intent.mjs";

test("recognizes concise sacred-subject image requests without the word image", () => {
  for (const prompt of [
    "Generate Lord Shiva",
    "Create a beautiful Lord Shiva with the crescent moon",
    "Draw Hanuman",
    "Make a detailed portrait of Lord Ganesha",
    "Please create Krishna",
  ]) assert.equal(isImageGenerationRequest(prompt), true, prompt);
});

test("recognizes explicit image creation requests", () => {
  assert.equal(isImageGenerationRequest("Create a cinematic image of a mountain temple"), true);
  assert.equal(isImageGenerationRequest("Please generate a portrait of my dog"), true);
});

test("does not route ordinary deity questions into image generation", () => {
  assert.equal(isImageGenerationRequest("Explain the story of Lord Shiva"), false);
  assert.equal(isImageGenerationRequest("What are Hanuman's qualities?"), false);
});

test("recognizes image refinement instructions", () => {
  for (const prompt of [
    "Make the background cinematic",
    "Make background cinematic",
    "Make the lighting more dramatic",
    "Change the sky to a starry night",
    "Remove the extra person",
    "Add a trident beside Shiva",
    "Make it more realistic",
  ]) assert.equal(isImageEditRequest(prompt), true, prompt);
});

test("does not mistake unrelated conversation for image editing", () => {
  assert.equal(isImageEditRequest("Help me change my career"), false);
  assert.equal(isImageEditRequest("Explain the background of this story"), false);
});

test("routes short attached-image enhancement commands to reference editing", () => {
  for (const prompt of [
    "Enhance",
    "Enhance this image",
    "Please enhance the picture",
    "Improve this photo",
    "Upscale this image",
    "Restore this picture",
    "Retouch",
    "Clean up this photo",
    "Make this image clearer",
    "Make this better",
    "Fix this picture",
  ]) assert.equal(isImageEditRequest(prompt), true, prompt);
});


test("recognizes direct natural-language video creation requests", () => {
  for (const prompt of [
    "Create a video of Lord Shiva meditating on Mount Kailash",
    "Generate a cinematic video of a mountain river",
    "Make a 10-second animation of a flower opening",
    "Produce a short film showing a rainy Bengaluru street",
    "Animate this image into a video",
    "Turn this photo into a video",
  ]) assert.equal(isVideoGenerationRequest(prompt), true, prompt);
});

test("does not route video questions or general explanations into generation", () => {
  for (const prompt of [
    "What is video generation?",
    "How do I make a video?",
    "Explain how animation works",
    "Can you recommend video editing software?",
  ]) assert.equal(isVideoGenerationRequest(prompt), false, prompt);
});

test("recognizes explicit image-creation commands in common Indian languages and transliteration", () => {
  for (const prompt of [
    "ನನಗೆ ಒಂದು ಚಿತ್ರ ರಚಿಸಿ",
    "एक सुंदर तस्वीर बनाओ",
    "படம் உருவாக்கு",
    "చిత్రం సృష్టించు",
    "ചിത്രം സൃഷ്ടിക്കൂ",
    "ond image create maadu",
    "image maadi",
  ]) assert.equal(isImageGenerationRequest(prompt), true, prompt);
});

test("recognizes explicit video-creation commands in common Indian languages and transliteration", () => {
  for (const prompt of [
    "ಒಂದು ವಿಡಿಯೋ ಮಾಡಿ",
    "एक वीडियो बनाओ",
    "வீடியோ உருவாக்கு",
    "వీడియో సృష్టించు",
    "വീഡിയോ ഉണ്ടാക്കൂ",
    "video create maadu",
    "video maadi",
  ]) assert.equal(isVideoGenerationRequest(prompt), true, prompt);
});

test("does not turn ordinary multilingual questions into creative generation", () => {
  for (const prompt of [
    "ಚಿತ್ರವನ್ನು ಹೇಗೆ ರಚಿಸಬೇಕು?",
    "ವೀಡಿಯೊ ಹೇಗೆ ಮಾಡುವುದು?",
    "तस्वीर कैसे बनाते हैं?",
    "वीडियो कैसे बनाते हैं?",
    "படம் எப்படி உருவாக்குவது?",
    "வீடியோ எவ்வாறு உருவாக்குவது?",
    "చిత్రం ఎలా సృష్టించాలి?",
    "వీడియో ఎలా తయారు చేస్తారు?",
    "ചിത്രം എങ്ങനെ സൃഷ്ടിക്കാം?",
    "വീഡിയോ എങ്ങനെ ഉണ്ടാക്കാം?",
    "How does image generation work?",
  ]) {
    assert.equal(isImageGenerationRequest(prompt), false, prompt);
    assert.equal(isVideoGenerationRequest(prompt), false, prompt);
  }
});
