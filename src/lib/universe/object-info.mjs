const universeObjects = Object.freeze({
  "Violet planet": Object.freeze({
    title: "Violet planet",
    category: "Ringed world",
    description: "A calm violet world wrapped in a broad, softly illuminated ring system.",
  }),
  "Ocean planet": Object.freeze({
    title: "Ocean planet",
    category: "Blue world",
    description: "A deep-blue world with a cool atmosphere, set against distant star fields.",
  }),
  Moon: Object.freeze({
    title: "Moon",
    category: "Natural satellite",
    description: "A small companion world travelling through the same quiet planetary neighbourhood.",
  }),
  "Azure gas giant": Object.freeze({
    title: "Azure gas giant",
    category: "Giant planet",
    description: "A vast blue giant with a wide ring system and a nearby belt of drifting rock.",
  }),
  "Violet terrestrial world": Object.freeze({
    title: "Violet terrestrial world",
    category: "Rocky planet",
    description: "A distant rocky world with a soft violet atmosphere and a slow-moving orbit.",
  }),
  "Outer moon": Object.freeze({
    title: "Outer moon",
    category: "Natural satellite",
    description: "A small outer moon tracing a path around the blue giant's distant system.",
  }),
  "Ice moon": Object.freeze({
    title: "Ice moon",
    category: "Natural satellite",
    description: "A cool, pale moon suspended among the outer stars.",
  }),
  "Spiral galaxy": Object.freeze({
    title: "Spiral galaxy",
    category: "Galaxy",
    description: "A luminous spiral of star-rich arms, dust lanes and a bright central core.",
  }),
});

export function getUniverseObjectInfo(name) {
  if (typeof name !== "string") return null;
  return universeObjects[name] || null;
}
