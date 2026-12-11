const universeObjects = Object.freeze({
  Sun: Object.freeze({
    title: "Sun", category: "G2V main-sequence star",
    description: "The Solar System's star. The scene uses an illustrative corona and flare loops; these are not a live solar observation.",
    classification: "real-object",
  }),
  Mercury: Object.freeze({
    title: "Mercury", category: "Terrestrial planet",
    description: "The innermost planet: a small, heavily cratered rocky world with an extremely thin exosphere and no natural moons.",
    classification: "real-object",
  }),
  Venus: Object.freeze({
    title: "Venus", category: "Terrestrial planet",
    description: "A rocky planet hidden beneath a dense carbon-dioxide atmosphere and highly reflective sulfuric-acid cloud decks. Its rotation is retrograde.",
    classification: "real-object",
  }),
  Earth: Object.freeze({
    title: "Earth", category: "Terrestrial planet",
    description: "An ocean-rich rocky planet with a nitrogen-oxygen atmosphere and one natural satellite, the Moon.",
    classification: "real-object",
  }),
  Mars: Object.freeze({
    title: "Mars", category: "Terrestrial planet",
    description: "A cold, iron-oxide-rich rocky planet with a thin carbon-dioxide atmosphere, polar ice caps and two small moons.",
    classification: "real-object",
  }),
  Jupiter: Object.freeze({
    title: "Jupiter", category: "Gas giant",
    description: "The largest planet, with a hydrogen-helium atmosphere, prominent banding, powerful storms and a faint ring system.",
    classification: "real-object",
  }),
  Saturn: Object.freeze({
    title: "Saturn", category: "Gas giant",
    description: "A hydrogen-helium giant surrounded by an extensive, bright system of icy rings and many natural satellites.",
    classification: "real-object",
  }),
  Uranus: Object.freeze({
    title: "Uranus", category: "Ice giant",
    description: "A cold ice giant with a pale cyan atmosphere, faint rings and an extreme axial tilt that makes it rotate nearly on its side.",
    classification: "real-object",
  }),
  Neptune: Object.freeze({
    title: "Neptune", category: "Ice giant",
    description: "A distant ice giant with a deep-blue atmosphere, fast winds, faint rings and the large moon Triton.",
    classification: "real-object",
  }),
  Moon: Object.freeze({
    title: "Moon", category: "Natural satellite",
    description: "Earth's natural satellite: a rocky, heavily cratered body that is tidally locked to Earth.",
    classification: "real-object",
  }),
  Amalthea: Object.freeze({title:"Amalthea",category:"Jovian natural satellite",description:"A small irregular inner moon of Jupiter. Its JPL JUP365 Laplace-plane mean orbit is illustrated.",classification:"real-object"}),
  Thebe: Object.freeze({title:"Thebe",category:"Jovian natural satellite",description:"An irregular inner moon of Jupiter with a reddish surface. Its JPL JUP365 Laplace-plane mean orbit is illustrated.",classification:"real-object"}),
  Adrastea: Object.freeze({title:"Adrastea",category:"Jovian natural satellite",description:"A small inner moon orbiting near Jupiter's main ring system. Its JPL JUP365 Laplace-plane mean orbit is illustrated.",classification:"real-object"}),
  Metis: Object.freeze({title:"Metis",category:"Jovian natural satellite",description:"An innermost small moon of Jupiter associated with material feeding the main ring. Its JPL JUP365 Laplace-plane mean orbit is illustrated.",classification:"real-object"}),
  Janus: Object.freeze({title:"Janus",category:"Saturnian natural satellite",description:"An inner moon of Saturn that shares a co-orbital relationship with Epimetheus. Its JPL SAT415 mean orbit is illustrated.",classification:"real-object"}),
  Epimetheus: Object.freeze({title:"Epimetheus",category:"Saturnian natural satellite",description:"A small inner moon of Saturn in a co-orbital relationship with Janus. Its JPL SAT415 mean orbit is illustrated.",classification:"real-object"}),
  Prometheus: Object.freeze({title:"Prometheus",category:"Saturnian natural satellite",description:"An inner moon of Saturn that helps shape the F ring. Its JPL SAT415 mean orbit is illustrated.",classification:"real-object"}),
  Pandora: Object.freeze({title:"Pandora",category:"Saturnian natural satellite",description:"An inner moon of Saturn that helps confine the F ring. Its JPL SAT415 mean orbit is illustrated.",classification:"real-object"}),
  Pan: Object.freeze({title:"Pan",category:"Saturnian natural satellite",description:"A small moon embedded in Saturn's Encke Gap. Its JPL SAT415 mean orbit is illustrated.",classification:"real-object"}),
  Phobos: Object.freeze({title:"Phobos",category:"Martian natural satellite",description:"Mars's larger inner moon. Its JPL MAR099 mean orbit is shown schematically in the Martian local Laplace plane.",classification:"real-object"}),
  Deimos: Object.freeze({title:"Deimos",category:"Martian natural satellite",description:"Mars's smaller outer moon. Its JPL MAR099 mean orbit is shown schematically in the Martian local Laplace plane.",classification:"real-object"}),
  Mimas: Object.freeze({title:"Mimas",category:"Saturnian natural satellite",description:"A small icy moon of Saturn, known for its large Herschel impact crater. Its JPL SAT441 mean orbit is illustrated.",classification:"real-object"}),
  Enceladus: Object.freeze({title:"Enceladus",category:"Saturnian natural satellite",description:"An icy Saturnian moon with active south-polar water-rich plumes and a subsurface ocean. Its JPL SAT441 mean orbit is illustrated.",classification:"real-object"}),
  Tethys: Object.freeze({title:"Tethys",category:"Saturnian natural satellite",description:"An icy mid-sized moon of Saturn. Its JPL SAT441 mean orbit is illustrated.",classification:"real-object"}),
  Dione: Object.freeze({title:"Dione",category:"Saturnian natural satellite",description:"An icy moon of Saturn with tectonic features and trailing-hemisphere wispy terrain. Its JPL SAT441 mean orbit is illustrated.",classification:"real-object"}),
  Rhea: Object.freeze({title:"Rhea",category:"Saturnian natural satellite",description:"Saturn's second-largest moon, an ice-rich heavily cratered body. Its JPL SAT441 mean orbit is illustrated.",classification:"real-object"}),
  Io: Object.freeze({
    title: "Io", category: "Jovian moon",
    description: "Jupiter's volcanically active moon, shaped by intense tidal heating.",
    classification: "real-object",
  }),
  Europa: Object.freeze({
    title: "Europa", category: "Jovian moon",
    description: "An icy moon of Jupiter with a fractured surface and strong evidence for a subsurface ocean.",
    classification: "real-object",
  }),
  Ganymede: Object.freeze({
    title: "Ganymede", category: "Jovian moon",
    description: "Jupiter's largest moon and the largest natural satellite in the Solar System.",
    classification: "real-object",
  }),
  Callisto: Object.freeze({
    title: "Callisto", category: "Jovian moon",
    description: "A heavily cratered outer Galilean moon of Jupiter.",
    classification: "real-object",
  }),
  Titan: Object.freeze({
    title: "Titan", category: "Saturnian moon",
    description: "Saturn's largest moon, with a dense nitrogen atmosphere and lakes and seas of liquid hydrocarbons.",
    classification: "real-object",
  }),
  Miranda: Object.freeze({title:"Miranda",category:"Uranian natural satellite",description:"An icy moon of Uranus with dramatic cliffs and heavily varied terrain. Its JPL URA182 equatorial mean orbit is illustrated.",classification:"real-object"}),
  Ariel: Object.freeze({title:"Ariel",category:"Uranian natural satellite",description:"A relatively bright icy moon of Uranus with extensive fault valleys. Its JPL URA182 equatorial mean orbit is illustrated.",classification:"real-object"}),
  Umbriel: Object.freeze({title:"Umbriel",category:"Uranian natural satellite",description:"A dark, heavily cratered icy moon of Uranus. Its JPL URA182 equatorial mean orbit is illustrated.",classification:"real-object"}),
  Titania: Object.freeze({title:"Titania",category:"Uranian natural satellite",description:"The largest moon of Uranus, an icy body with large canyons and impact structures. Its JPL URA182 equatorial mean orbit is illustrated.",classification:"real-object"}),
  Oberon: Object.freeze({title:"Oberon",category:"Uranian natural satellite",description:"The outermost of Uranus's five major classical moons, heavily cratered and icy. Its JPL URA182 equatorial mean orbit is illustrated.",classification:"real-object"}),
  Naiad: Object.freeze({title:"Naiad",category:"Neptunian natural satellite",description:"Neptune's innermost known regular moon. Its JPL NEP098 equatorial mean orbit is illustrated.",classification:"real-object"}),
  Thalassa: Object.freeze({title:"Thalassa",category:"Neptunian natural satellite",description:"A small inner moon of Neptune in a close orbit. Its JPL NEP098 equatorial mean orbit is illustrated.",classification:"real-object"}),
  Despina: Object.freeze({title:"Despina",category:"Neptunian natural satellite",description:"A small inner moon of Neptune, orbiting within the planet's ring region. Its JPL NEP098 equatorial mean orbit is illustrated.",classification:"real-object"}),
  Galatea: Object.freeze({title:"Galatea",category:"Neptunian natural satellite",description:"An inner moon of Neptune that helps confine parts of the Adams ring. Its JPL NEP098 equatorial mean orbit is illustrated.",classification:"real-object"}),
  Larissa: Object.freeze({title:"Larissa",category:"Neptunian natural satellite",description:"An irregularly shaped inner moon of Neptune. Its JPL NEP098 equatorial mean orbit is illustrated.",classification:"real-object"}),
  Proteus: Object.freeze({title:"Proteus",category:"Neptunian natural satellite",description:"Neptune's second-largest moon, dark and irregularly shaped. Its JPL NEP098 equatorial mean orbit is illustrated.",classification:"real-object"}),
  Hippocamp: Object.freeze({title:"Hippocamp",category:"Neptunian natural satellite",description:"A small inner moon of Neptune discovered in images from the Hubble Space Telescope. Its JPL NEP098 equatorial mean orbit is illustrated.",classification:"real-object"}),
  Triton: Object.freeze({
    title: "Triton", category: "Neptunian moon",
    description: "Neptune's large retrograde moon, likely captured from the Kuiper Belt.",
    classification: "real-object",
  }),
  "Fictional exoplanet moon": Object.freeze({
    title: "Fictional exoplanet moon", category: "Artistic satellite concept",
    description: "A decorative moon concept orbiting a fictional world in the background scene. It is not Earth’s Moon or a mapped natural satellite.",
    classification: "fictional-concept",
  }),
  "Violet planet": Object.freeze({
    title: "Fictional violet planet", category: "Artistic exoplanet concept",
    description: "A fictional world used for atmosphere and lighting studies; it is not a confirmed astronomical object and its surface is not observational data.",
    classification: "fictional-concept",
  }),
  "Ocean planet": Object.freeze({
    title: "Fictional ocean planet", category: "Artistic exoplanet concept",
    description: "A fictional ocean-world concept. Its colour and surface pattern are artistic, not a verified map of a discovered planet.",
    classification: "fictional-concept",
  }),
  "Azure gas giant": Object.freeze({
    title: "Fictional azure gas giant", category: "Artistic exoplanet concept",
    description: "A fictional gas-giant concept. Its colour, ring appearance and orbital placement do not represent a catalogued planet.",
    classification: "fictional-concept",
  }),
  "Violet terrestrial world": Object.freeze({
    title: "Fictional terrestrial world", category: "Artistic exoplanet concept",
    description: "A fictional rocky-world concept; the violet atmosphere and terrain are stylized rather than measured.",
    classification: "fictional-concept",
  }),
  "Outer moon": Object.freeze({
    title: "Fictional outer moon", category: "Artistic satellite concept",
    description: "A fictional moon used as a visual element. It is not assigned to a real planetary system.",
    classification: "fictional-concept",
  }),
  "Ice moon": Object.freeze({
    title: "Fictional ice moon", category: "Artistic satellite concept",
    description: "A fictional icy satellite concept, not a rendering of a named moon.",
    classification: "fictional-concept",
  }),
  "Glacial ring world": Object.freeze({
    title: "Fictional glacial ring world", category: "Artistic exoplanet concept",
    description: "A fictional icy ringed-world concept; its rings, size and location are not astronomical measurements.",
    classification: "fictional-concept",
  }),
  "Glacial moon": Object.freeze({
    title: "Fictional glacial moon", category: "Artistic satellite concept",
    description: "A fictional icy satellite concept, not a rendering of a named Solar System moon.",
    classification: "fictional-concept",
  }),
  "Volcanic lava world": Object.freeze({
    title: "Fictional volcanic world", category: "Artistic exoplanet concept",
    description: "A fictional volcanic-world concept with stylized molten fissures, not a mapped real planet.",
    classification: "fictional-concept",
  }),
  "Binary system — golden companion": Object.freeze({
    title: "Binary-star illustration", category: "Stellar system",
    description: "A schematic eccentric binary with mass-weighted motion around a shared barycentre. Component masses and orbital elements are illustrative, not measurements of a named system.",
    classification: "scientific-illustration",
  }),
  "Binary system — blue companion": Object.freeze({
    title: "Binary-star illustration", category: "Stellar system",
    description: "The companion in a schematic barycentric binary. Its colour and component parameters are illustrative rather than catalogue data.",
    classification: "scientific-illustration",
  }),
  "Blue giant star": Object.freeze({
    title: "Blue giant star", category: "Stellar type",
    description: "A generic hot, luminous blue-star illustration. It is not a named star and has no catalogue-backed position or measured parameters in this scene.",
    classification: "scientific-illustration",
  }),
  "Red giant star": Object.freeze({
    title: "Red giant star", category: "Stellar type",
    description: "A generic evolved red-star illustration. It is not a named star and has no catalogue-backed position or measured parameters in this scene.",
    classification: "scientific-illustration",
  }),
  "Pulsar — rotating neutron star": Object.freeze({
    title: "Pulsar", category: "Neutron star",
    description: "A schematic rotating neutron star with tilted magnetic beams. Its spin rate, magnetic inclination and position are illustrative, not tied to a discovered pulsar.",
    classification: "scientific-illustration",
  }),
  "Quasar — active galactic nucleus": Object.freeze({
    title: "Quasar", category: "Active galactic nucleus",
    description: "A generic black-hole accretion-disk and bipolar-jet illustration. It is not a reconstruction of a specific observed quasar.",
    classification: "scientific-illustration",
  }),
  "Supernova remnant": Object.freeze({
    title: "Supernova remnant", category: "Stellar remnant",
    description: "A schematic expanding shock shell. The age, expansion velocity, composition and location are illustrative, not a measured remnant.",
    classification: "scientific-illustration",
  }),
  "Galaxy cluster — spiral member": Object.freeze({
    title: "Galaxy-cluster member", category: "Spiral galaxy morphology",
    description: "A generic spiral member in an illustrative galaxy group, not a specific catalogue galaxy.",
    classification: "scientific-illustration",
  }),
  "Galaxy cluster — irregular member": Object.freeze({
    title: "Galaxy-cluster member", category: "Irregular galaxy morphology",
    description: "A generic irregular member in an illustrative galaxy group, not a specific catalogue galaxy.",
    classification: "scientific-illustration",
  }),
  "Galaxy cluster — barred member": Object.freeze({
    title: "Galaxy-cluster member", category: "Barred spiral morphology",
    description: "A generic barred-spiral member in an illustrative galaxy group, not a specific catalogue galaxy.",
    classification: "scientific-illustration",
  }),
  "Galaxy cluster — dwarf member": Object.freeze({
    title: "Galaxy-cluster member", category: "Dwarf galaxy morphology",
    description: "A generic dwarf-galaxy member in an illustrative galaxy group, not a specific catalogue galaxy.",
    classification: "scientific-illustration",
  }),
  "Spiral galaxy": Object.freeze({
    title: "Spiral galaxy", category: "Galaxy morphology",
    description: "A generic spiral-galaxy visualization showing a central bulge, disk and spiral arms; it is not a specific observed galaxy.",
    classification: "scientific-illustration",
  }),
  "Elliptical galaxy": Object.freeze({
    title: "Elliptical galaxy", category: "Galaxy morphology",
    description: "A generic elliptical-galaxy visualization; the stars and structure are illustrative rather than a survey image.",
    classification: "scientific-illustration",
  }),
  "Barred spiral galaxy": Object.freeze({
    title: "Barred spiral galaxy", category: "Galaxy morphology",
    description: "A generic barred-spiral morphology with a central stellar bar and spiral arms, not a specific observed galaxy.",
    classification: "scientific-illustration",
  }),
  "Irregular galaxy": Object.freeze({
    title: "Irregular galaxy", category: "Galaxy morphology",
    description: "A generic irregular-galaxy visualization without a defined spiral or elliptical symmetry.",
    classification: "scientific-illustration",
  }),
});

export function getUniverseObjectInfo(name) {
  if (typeof name !== "string") return null;
  return universeObjects[name] || null;
}
