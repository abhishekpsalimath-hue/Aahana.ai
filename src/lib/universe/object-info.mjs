const universeObjects = Object.freeze({
  "Violet planet": ["Ringed world concept", "A stylized ringed planet in Aahana's visual universe. Its colour and appearance are artistic design choices, not a claim about a discovered exoplanet."],
  "Ocean planet": ["Ocean-world concept", "A blue planetary concept suggesting a world with extensive liquid-water environments. No real ocean has been confirmed on this fictional visualized world."],
  "Moon": ["Natural satellite", "A natural satellite: an object that orbits a planet or dwarf planet and is held by gravity."],
  "Azure gas giant": ["Giant-planet concept", "A stylized giant planet with a deep atmosphere and rings. Gas giants are dominated by thick gaseous envelopes rather than a solid surface like Earth's."],
  "Violet terrestrial world": ["Rocky-planet concept", "A stylized rocky world. Terrestrial planets have solid surfaces and are composed largely of rock and metal."],
  "Outer moon": ["Natural satellite", "A moon on a more distant orbit in this fictional planetary system. Its exact composition and physical properties are not specified."],
  "Ice moon": ["Icy natural satellite", "A moon concept with a cold, ice-rich surface. Several real moons in our Solar System have icy crusts, and some may host subsurface oceans."],
  "Glacial ring world": ["Icy ringed-planet concept", "A stylized cold world with rings. The glacial appearance is an artistic treatment, not an identified astronomical object."],
  "Volcanic lava world": ["Volcanic-planet concept", "A stylized world shaped by intense volcanism. Lava worlds are useful artistic and scientific concepts, but this named object is fictional."],
  "Glacial moon": ["Icy natural satellite", "A cold moon concept with an ice-rich exterior. The visual does not establish whether liquid water exists beneath its surface."],
  "Spiral galaxy": ["Spiral galaxy", "A galaxy with a flattened rotating disk, a central concentration of stars and spiral arms containing stars, gas and dust."],
  "Elliptical galaxy": ["Elliptical galaxy", "A rounded or elongated galaxy with a smooth stellar distribution and comparatively little cold gas and dust in many examples."],
  "Barred spiral galaxy": ["Barred spiral galaxy", "A spiral galaxy whose central stars form an elongated bar. Spiral arms often emerge from the ends of that bar."],
  "Irregular galaxy": ["Irregular galaxy", "A galaxy without a clear large-scale spiral or elliptical shape. Interactions and internal processes can contribute to its uneven structure."],
  "Galaxy cluster — spiral member": ["Galaxy-cluster member", "A spiral-shaped galaxy shown as one member of a larger gravitationally bound galaxy cluster."],
  "Galaxy cluster — irregular member": ["Galaxy-cluster member", "An irregular galaxy shown within a cluster environment. The label describes the visualized member, not a named real galaxy."],
  "Galaxy cluster — elliptical member": ["Galaxy-cluster member", "An elliptical galaxy shown as one member of a larger galaxy cluster."],
  "Galaxy cluster — polar-ring member": ["Polar-ring galaxy concept", "A galaxy concept with a ring of stars and gas orbiting in a plane strongly tilted relative to the main galaxy. Such systems are rare but observed."],
  "Binary system — golden companion": ["Binary-star component", "One star in a visualized binary system. Binary stars orbit a shared centre of mass under their mutual gravitational attraction."],
  "Binary system — blue companion": ["Binary-star component", "The companion star in a visualized binary system. The colour is a rendering choice and is not a measured stellar classification."],
  "Blue giant star": ["Giant star concept", "A hot, luminous blue-star concept. Blue stellar colours generally indicate high surface temperatures; the displayed object is not a measured star."],
  "Red giant star": ["Red giant star concept", "A cool, expanded stellar phase. Real red giants form as stars evolve and their outer layers expand."],
  "Pulsar": ["Pulsar", "A rapidly rotating, highly magnetized neutron star that emits beams of radiation. A pulse is observed when a beam sweeps across our line of sight."],
  "Pulsar — rotating neutron star": ["Neutron star", "A neutron star is the extremely dense remnant of a massive star. Some rotate rapidly and are observed as pulsars."],
  "Pulsar — north relativistic beam": ["Pulsar emission beam", "A stylized beam representing radiation emitted near a pulsar's magnetic poles. The beam is a visualization, not a directly visible solid jet."],
  "Pulsar — south relativistic beam": ["Pulsar emission beam", "A stylized beam representing radiation emitted near the opposite magnetic pole of a rotating neutron star."],
  "Quasar — active galactic nucleus": ["Quasar", "A quasar is an exceptionally luminous active galactic nucleus powered by matter accreting onto a supermassive black hole."],
  "Quasar — accretion disk": ["Accretion disk", "A rotating structure of hot gas and dust spiralling toward a compact massive object. Friction and compression can make the disk extremely luminous."],
  "Quasar — north relativistic jet": ["Relativistic jet", "A narrow outflow launched from the region around an active galactic nucleus. Material can travel at speeds close to the speed of light."],
  "Quasar — south relativistic jet": ["Relativistic jet", "The opposite-side jet in a bipolar outflow from an active galactic nucleus. The paired jets are shown schematically."],
  "Supernova remnant": ["Supernova remnant", "Expanding gas and debris left after a stellar explosion. Remnants interact with surrounding interstellar material and can persist for thousands of years."],
  "Supernova — expanding remnant shell": ["Supernova-remnant shell", "A shell-like structure of expanding stellar debris, representing material ejected during a supernova explosion."],
  "Supernova — shock-front ring": ["Shock front", "A stylized ring marking a propagating shock front as expanding supernova material interacts with surrounding gas."],
  "Black hole — event horizon": ["Event horizon", "The boundary around a black hole beyond which no signal, including light, can escape to distant observers."],
  "Black hole — outer accretion disk": ["Accretion disk", "A hot, rotating disk of matter orbiting a black hole. The disk is outside the event horizon; it is not part of the black hole itself."],
  "Black hole — inner accretion disk": ["Inner accretion flow", "The hotter inner region of the accretion flow close to a black hole. Its detailed structure depends on the black hole and surrounding matter."],
  "Black hole — gravitational lensing halo": ["Gravitational lensing", "A visual halo representing how a black hole's gravity bends light from nearby and background sources. The halo is an optical effect, not a solid shell."],
  "Amber desert planet": ["Desert-world concept", "A stylized dry planetary surface. The name and colour are creative labels and do not identify a real exoplanet."],
  "Remote system moon": ["Natural satellite concept", "A moon in a distant, fictional planetary system. Its physical properties are intentionally left unspecified."],
  "Turquoise ocean world": ["Ocean-world concept", "A stylized blue-green planet suggesting an ocean-rich environment. The appearance is artistic, not evidence of a confirmed global ocean."],
  "Remote system star": ["Distant star concept", "A star in a fictional remote planetary system. No distance, mass, age or spectral classification is assigned."],
  "Planet A — inner rocky world": ["Rocky-planet concept", "A fallback label for the inner rocky world in the scene. It is a fictional visual object, not a named exoplanet."],
  "Planet B — ringed gas giant": ["Ringed giant-planet concept", "A fallback label for the ringed giant planet in the scene. Its appearance is a visualization, not a measured astronomical object."],
  "Moon — inner system": ["Natural satellite concept", "A fallback label for a moon in the inner fictional planetary system."],
  "Planet C — blue world": ["Blue-planet concept", "A fallback label for a blue planetary body in the scene. Its colour is an artistic choice."],
  "Planet D — outer rocky world": ["Rocky-planet concept", "A fallback label for an outer rocky planet in the fictional system."],
  "Moon C — outer system": ["Natural satellite concept", "A fallback label for a moon in the outer fictional planetary system."],
  "Moon D — outer system": ["Natural satellite concept", "A fallback label for another moon in the outer fictional planetary system."],
  "Planet E — ringed world": ["Ringed-planet concept", "A fallback label for a ringed planet in the scene. The object is a creative visualization."],
  "Planet F — distant world": ["Distant-planet concept", "A fallback label for a distant fictional planet. No real-world identity or physical measurements are implied."],
  "Moon E — ringed planet satellite": ["Natural satellite concept", "A fallback label for a moon orbiting the fictional ringed planet."],
  "Binary system — blue star": ["Binary-star component", "A fallback label for one component of the visualized binary star system. The colour is a design treatment."],
  "Binary system — red star": ["Binary-star component", "A fallback label for the companion in the visualized binary star system."],
  "Blue giant star with solar-flare loops": ["Blue giant-star concept", "A stylized blue giant with decorative flare loops. The loops are visual effects, not a measured stellar feature."],
  "Distant star": ["Background star", "One of the procedurally generated background stars in Aahana's sky. Its numbered label is a visual selection ID, not an astronomical catalogue designation."]
});

export function getUniverseObjectInfo(name) {
  if (typeof name !== "string") return null;
  const match = name.match(/^Distant star #(\d{4})$/);
  const starIndex = match ? Number(match[1]) : 0;
  const isGeneratedStar = starIndex >= 1 && starIndex <= 1500;
  const entry = universeObjects[name] || (isGeneratedStar ? universeObjects["Distant star"] : null);
  if (!entry) return null;
  return Object.freeze({
    title: name,
    category: entry[0],
    description: entry[1],
  });
}
