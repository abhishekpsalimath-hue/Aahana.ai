import * as THREE from "three";

export const COSMIC_BUDGET = Object.freeze([
  { id: "normal", label: "Normal matter", pct: 5, text: "Stars, planets, moons, asteroids, comets, gas and living things: everything made of atoms." },
  { id: "dark-matter", label: "Dark matter", pct: 27, text: "Invisible matter inferred from gravity; it helps explain how galaxies and clusters hold together." },
  { id: "dark-energy", label: "Dark energy", pct: 68, text: "The name for the unknown cause of the universe's accelerating expansion." },
]);

export const LAYER_FACTS = Object.freeze({
  eht: "The Event Horizon Telescope collaboration released the first image of M87* in 2019 and the first image of Sagittarius A* in 2022.",
  darkMatter: "Dark matter is mapped indirectly through gravitational effects, including gravitational lensing and the motion of galaxies.",
  darkEnergy: "Dark energy describes the observed accelerated expansion of the universe; its physical nature remains unknown.",
});

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function makeCraft(kind, palette) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: palette.body, metalness: 0.48, roughness: 0.42 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd6a84b, metalness: 0.72, roughness: 0.28 });
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x172a55, metalness: 0.42, roughness: 0.38, emissive: 0x101c45, emissiveIntensity: 0.16 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xdfe4ed, metalness: 0.38, roughness: 0.4 });
  const addBox = (w, h, d, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z); group.add(mesh); return mesh;
  };
  const addCylinder = (rTop, rBottom, depth, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, depth, 16), material);
    mesh.rotation.x = Math.PI / 2; mesh.position.set(x, y, z); group.add(mesh); return mesh;
  };
  if (kind === "jwst") {
    // Compact 18-segment gold mirror, dark instrument bus and five sunshield planes.
    for (let row = -2; row <= 2; row++) for (let col = -2; col <= 2; col++) {
      if (Math.abs(row + col) > 2) continue;
      const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.035, 6), goldMat);
      mirror.position.set(col * 0.22 + row * 0.11, row * 0.19, -0.18); group.add(mirror);
    }
    for (let i = 0; i < 5; i++) addBox(2.5 - i * 0.08, 1.3 - i * 0.04, 0.018, whiteMat, 0, 0, 0.34 + i * 0.035);
    addBox(0.56, 0.55, 0.52, bodyMat, 0, -0.5, -0.45);
    addCylinder(0.18, 0.18, 0.16, goldMat, 0, -0.5, -0.82);
  } else if (kind === "euclid") {
    addCylinder(0.32, 0.42, 0.9, bodyMat);
    addCylinder(0.68, 0.68, 0.035, panelMat, 0, 0, 0.46);
    addCylinder(0.16, 0.2, 0.7, goldMat, 0, 0, -0.72);
    addBox(1.5, 0.025, 0.48, panelMat, 1.0, 0, -0.18);
    addBox(1.5, 0.025, 0.48, panelMat, -1.0, 0, -0.18);
  } else if (kind === "spherex") {
    for (let i = 0; i < 3; i++) addCylinder(0.28 + i * 0.13, 0.38 + i * 0.13, 0.24, i === 1 ? whiteMat : bodyMat, 0, 0, 0.24 - i * 0.3);
    addBox(1.4, 0.025, 0.34, panelMat, 0.88, 0, -0.5);
    addBox(1.4, 0.025, 0.34, panelMat, -0.88, 0, -0.5);
  } else if (kind === "orion") {
    addCylinder(0.22, 0.48, 0.75, whiteMat, 0, 0, 0.08);
    addCylinder(0.48, 0.48, 0.48, goldMat, 0, 0, -0.52);
    for (let i = 0; i < 4; i++) {
      const wing = new THREE.Group(); wing.rotation.z = i * Math.PI / 2 + Math.PI / 4;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.025, 0.36), panelMat);
      panel.position.x = 0.72; wing.add(panel); group.add(wing);
    }
  } else if (kind === "juice" || kind === "lucy" || kind === "dart" || kind === "parker") {
    addBox(kind === "parker" ? 0.55 : 0.5, 0.42, 0.5, bodyMat);
    const wingLength = kind === "juice" ? 2.3 : kind === "lucy" ? 1.65 : kind === "dart" ? 1.25 : 0.85;
    addBox(wingLength, 0.025, 0.42, panelMat, wingLength * 0.58, 0, 0);
    addBox(wingLength, 0.025, 0.42, panelMat, -wingLength * 0.58, 0, 0);
    addCylinder(kind === "parker" ? 0.5 : 0.22, kind === "parker" ? 0.5 : 0.22, 0.08, kind === "parker" ? whiteMat : goldMat, 0, 0, 0.36);
    if (kind === "lucy" || kind === "juice") addCylinder(0.26, 0.26, 0.08, whiteMat, 0, 0, -0.4);
  }
  group.traverse((object) => {
    if (object.isMesh) { object.castShadow = false; object.receiveShadow = false; }
  });
  return group;
}

function addLabelAnchor(object, id, name, fact, selectables) {
  const assign = (target) => {
    target.userData.universeName = name;
    target.userData.universeFact = fact;
    target.userData.universeId = id;
    if (target.isMesh || target.isPoints) selectables.push(target);
  };
  assign(object);
  object.traverse?.((child) => { if (child !== object && (child.isMesh || child.isPoints)) assign(child); });
  if (!object.isMesh && !object.isPoints && !object.children?.some((child) => child.isMesh || child.isPoints)) selectables.push(object);
}

export function buildRealMissionLayer({ scene, universe, planetA, planetB, moon, blackHole, cosmicWeb, compact = false }) {
  const selectables = [];
  const motion = [];
  const disposable = [];
  const bodyPalette = { body: 0xb9bdc9 };
  const addCraft = (id, name, kind, position, scale, fact, parent = universe) => {
    const craft = makeCraft(kind, bodyPalette);
    craft.position.copy(position); craft.scale.setScalar(scale);
    parent.add(craft); addLabelAnchor(craft, id, name, fact, selectables);
    motion.push({ object: craft, phase: motion.length * 1.7, base: position.clone(), spin: 0.08 + motion.length * 0.012 });
    disposable.push(craft);
    return craft;
  };
  const orbit = (id, name, kind, center, radius, scale, fact, speed, phase = 0) => {
    const pivot = new THREE.Group(); pivot.position.copy(center); universe.add(pivot);
    const craft = makeCraft(kind, bodyPalette); craft.scale.setScalar(scale); craft.position.set(radius, 0, 0); pivot.add(craft);
    addLabelAnchor(craft, id, name, fact, selectables);
    motion.push({ object: pivot, phase, spin: speed, orbital: true });
    disposable.push(pivot);
    return craft;
  };

  // Mission locations are deliberately schematic and not to scale. L2 and orbital
  // placements are explanatory visual cues, not live ephemerides or current spacecraft telemetry.
  const jwstFact = "NASA/ESA/CSA infrared observatory operating near the Sun–Earth L2 point, about 1.5 million km from Earth. Its 18-segment gold mirror sits behind a five-layer sunshield.";
  const euclidFact = "ESA observatory near Sun–Earth L2, mapping galaxy shapes and distances to investigate dark matter and dark energy.";
  addCraft("jwst", "James Webb Space Telescope", "jwst", v(5.8, 4.8, -17.5), compact ? 0.25 : 0.34, jwstFact);
  addCraft("euclid", "Euclid", "euclid", v(8.4, 3.0, -22), compact ? 0.22 : 0.3, euclidFact);

  orbit("spherex", "SPHEREx", "spherex", planetB.position, 2.45, compact ? 0.2 : 0.26,
    "NASA all-sky spectral survey mission in a low-Earth polar orbit; it maps the sky to study galaxy formation and interstellar water ice.", 0.42, 0.8);
  orbit("orion", "Orion / Artemis", "orion", moon.position, 1.15, compact ? 0.22 : 0.29,
    "Orion is the crew spacecraft for NASA's Artemis missions. This lunar-orbit vignette illustrates the programme, not a claim that Orion is currently orbiting the Moon.", 0.32, 1.4);
  orbit("juice", "JUICE", "juice", planetA.position, 2.8, compact ? 0.19 : 0.25,
    "ESA's Jupiter Icy Moons Explorer studies Jupiter and its icy moons. It performs flybys of Europa and Callisto and is planned to enter orbit around Ganymede later in its mission.", 0.24, 2.1);

  const parkerCraft = addCraft("parker", "Parker Solar Probe", "parker", v(-2.2, 5, -5), compact ? 0.22 : 0.29,
    "NASA spacecraft repeatedly passes through the Sun's corona to study coronal heating and how the solar wind is accelerated.");
  motion[motion.length - 1].parkerOrbit = true;
  const parkerOrbit = new THREE.Group(); parkerOrbit.position.set(0, 5, -5); universe.add(parkerOrbit);
  const orbitCurve = new THREE.EllipseCurve(0, 0, 2.7, 1.65, 0, Math.PI * 2, false, 0.22);
  const orbitPoints = orbitCurve.getPoints(96).map((p) => v(p.x, p.y, 0));
  const orbitLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(orbitPoints), new THREE.LineBasicMaterial({ color: 0xf3b77d, transparent: true, opacity: 0.24 }));
  parkerOrbit.add(orbitLine); disposable.push(parkerOrbit);

  // A restrained Parker-spiral wind, with a low particle budget on mobile.
  const windCount = compact ? 180 : 420;
  const windPositions = new Float32Array(windCount * 3);
  const windGeometry = new THREE.BufferGeometry();
  windGeometry.setAttribute("position", new THREE.BufferAttribute(windPositions, 3));
  const windMaterial = new THREE.PointsMaterial({ color: 0xffd2a0, size: compact ? 0.035 : 0.045, transparent: true, opacity: 0.42, depthWrite: false });
  const wind = new THREE.Points(windGeometry, windMaterial); wind.frustumCulled = false; universe.add(wind);
  for (let i = 0; i < windCount; i++) {
    const r = 1.4 + (i / windCount) * 13, a = i * 2.39996 - r * 0.48;
    windPositions.set([Math.cos(a) * r, Math.sin(a) * r * 0.58, -5.2 + Math.sin(a * 0.35) * 0.7], i * 3);
  }
  windGeometry.attributes.position.needsUpdate = true;
  disposable.push(wind);

  // Didymos and Dimorphos with a repeatable schematic DART approach/impact sequence.
  const binary = new THREE.Group(); binary.position.set(-4.8, -4.0, -28); universe.add(binary);
  const asteroidMat = new THREE.MeshStandardMaterial({ color: 0x746b63, roughness: 1 });
  const didymos = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 2), asteroidMat); didymos.scale.set(1.3, 0.9, 0.85); binary.add(didymos);
  const dimorphos = new THREE.Mesh(new THREE.IcosahedronGeometry(0.23, 1), asteroidMat); dimorphos.position.x = 1.35; binary.add(dimorphos);
  addLabelAnchor(didymos, "didymos", "Didymos", "Near-Earth binary asteroid system; Didymos is the primary body targeted by NASA's DART planetary-defence test.", selectables);
  addLabelAnchor(dimorphos, "dimorphos", "Dimorphos", "DART's 2022 kinetic impact changed Dimorphos's orbit around Didymos. The ejecta and orbit change are illustrated schematically.", selectables);
  const dart = makeCraft("dart", bodyPalette); dart.scale.setScalar(compact ? 0.2 : 0.26); binary.add(dart);
  addLabelAnchor(dart, "dart", "DART impact replay", "NASA's DART spacecraft intentionally impacted Dimorphos in 2022 and shortened its orbital period around Didymos.", selectables);
  motion.push({ object: binary, phase: 0, spin: 0.18, binary: true, dart });
  disposable.push(binary);

  // Lucy's two Trojan populations share Jupiter's orbit near the L4/L5 regions.
  const trojanGroup = new THREE.Group(); trojanGroup.position.copy(planetA.position); universe.add(trojanGroup);
  const trojanCount = compact ? 34 : 72, trojanPositions = new Float32Array(trojanCount * 3);
  for (let i = 0; i < trojanCount; i++) {
    const angle = i * 2.39996, radius = 1.2 + Math.sqrt(i / trojanCount) * 2.2;
    trojanPositions.set([Math.cos(angle) * radius, Math.sin(angle * 1.7) * 0.8, Math.sin(angle) * radius], i * 3);
  }
  const trojanGeometry = new THREE.BufferGeometry(); trojanGeometry.setAttribute("position", new THREE.BufferAttribute(trojanPositions, 3));
  const trojanMaterial = new THREE.PointsMaterial({ color: 0xc8b6a0, size: compact ? 0.045 : 0.06, transparent: true, opacity: 0.76 });
  const trojans = new THREE.Points(trojanGeometry, trojanMaterial); trojanGroup.add(trojans);
  const l4 = new THREE.Object3D(); l4.position.set(-4.8, 0.4, -1.8); trojanGroup.add(l4);
  const l5 = new THREE.Object3D(); l5.position.set(4.8, -0.4, 1.8); trojanGroup.add(l5);
  addLabelAnchor(l4, "trojans-l4", "Jupiter Trojan swarm L4", "Jupiter's L4 Trojan asteroids lead the planet by about 60 degrees in its orbit; NASA's Lucy mission explores this ancient population.", selectables);
  addLabelAnchor(l5, "trojans-l5", "Jupiter Trojan swarm L5", "Jupiter's L5 Trojan asteroids trail the planet by about 60 degrees in its orbit.", selectables);
  const lucy = addCraft("lucy", "Lucy", "lucy", v(planetA.position.x - 3.7, planetA.position.y + 1.3, planetA.position.z + 2.4), compact ? 0.2 : 0.27,
    "NASA's Lucy spacecraft explores primitive asteroids in Jupiter's Trojan swarms, fossils of the Solar System's formation.");
  motion.push({ object: trojanGroup, phase: 0.6, spin: 0.025, baseY: planetA.position.y });
  disposable.push(trojanGroup);

  // EHT targets: keep M87* and Sagittarius A* distinct in the scene.
  addLabelAnchor(blackHole, "sgr-a", "Sagittarius A*", LAYER_FACTS.eht, selectables);
  const m87 = new THREE.Group(); m87.position.set(-13.2, 5.1, -46); universe.add(m87);
  const m87Horizon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16), new THREE.MeshBasicMaterial({ color: 0x010107 }));
  const m87Ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.035, 7, 72), new THREE.MeshBasicMaterial({ color: 0xe5b98e, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  m87Ring.rotation.x = 1.08; m87.add(m87Horizon, m87Ring);
  const m87Disk = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.0, 80), new THREE.MeshBasicMaterial({ color: 0x9b77d8, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
  m87Disk.rotation.set(1.08, 0.12, -0.1); m87.add(m87Disk);
  addLabelAnchor(m87, "m87", "M87*", "The Event Horizon Telescope collaboration published the first image of the shadow of the supermassive black hole M87* in 2019.", selectables);
  disposable.push(m87);

  // Sagittarius A* vignette is anchored to the already-rendered galactic black hole.
  const s2Orbit = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.012, 5, 100), new THREE.MeshBasicMaterial({ color: 0x9dc7ff, transparent: true, opacity: 0.42 }));
  s2Orbit.position.copy(blackHole.position); s2Orbit.rotation.set(0.85, 0.25, 0.18); universe.add(s2Orbit);
  const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), new THREE.MeshBasicMaterial({ color: 0xc7e0ff }));
  s2Orbit.add(s2); addLabelAnchor(s2, "s2", "S2 star", "S2 is a star orbiting Sagittarius A*. Its roughly 16-year orbit provides a precision test of gravity near the Milky Way's central black hole.", selectables);
  motion.push({ object: s2Orbit, phase: 0, spin: 0.12 });
  disposable.push(s2Orbit);

  // A faint expansion shell is a visual metaphor only; no physical force is simulated.
  const expansion = new THREE.Group(); expansion.position.set(0, 0, -34); universe.add(expansion);
  const shellMaterial = new THREE.MeshBasicMaterial({ color: 0x9b83ff, wireframe: true, transparent: true, opacity: 0.045, depthWrite: false });
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(13, 1), shellMaterial); expansion.add(shell);
  disposable.push(expansion);
  let darkMatter = false, darkEnergy = false, elapsed = 0;
  const onLayer = (event) => {
    if (event.detail?.layer === "darkMatter") darkMatter = !!event.detail.enabled;
    if (event.detail?.layer === "darkEnergy") darkEnergy = !!event.detail.enabled;
  };
  window.addEventListener("aahana-universe-layer", onLayer);

  return {
    selectables,
    update(dt, reducedMotion) {
      if (reducedMotion) return;
      elapsed += dt;
      motion.forEach(({ object, phase, spin, orbital, parkerOrbit: isParkerOrbit, binary: isBinary, dart: dartCraft, baseY = 0 }) => {
        if (orbital) object.rotation.y = elapsed * spin + phase;
        else if (isParkerOrbit) {
          const angle = elapsed * spin + phase;
          object.position.set(Math.cos(angle) * 2.7, baseY + Math.sin(angle) * 1.65, -5);
          object.rotation.z = -angle * 0.3;
        } else if (isBinary) {
          object.rotation.y = Math.sin(elapsed * 0.22) * 0.08;
          const angle = elapsed * 0.7;
          object.children[1].position.set(Math.cos(angle) * 1.35, Math.sin(angle) * 0.42, Math.sin(angle) * 0.2);
          const replay = (elapsed % 24) / 24;
          dartCraft.visible = replay < 0.78;
          dartCraft.position.set(4.2 * (1 - replay / 0.78), 0.5 * Math.sin(replay * Math.PI), 0);
          if (replay >= 0.78) { dartCraft.visible = false; object.children[1].position.x = 1.1; }
        } else {
          object.rotation.y += dt * spin;
          object.position.y = Math.sin(elapsed * 0.38 + phase) * 0.06 + baseY;
        }
      });
      wind.rotation.z = elapsed * 0.025;
      s2Orbit.rotation.z = elapsed * 0.12;
      expansion.scale.setScalar(darkEnergy ? 1 + Math.min(elapsed * 0.002, 0.28) : 1);
      shellMaterial.opacity = darkEnergy ? 0.13 : 0.035;
      trojans.material.opacity = darkMatter ? 0.98 : 0.64;
      cosmicWeb?.traverse((child) => {
        if (!child.material) return;
        child.material.transparent = true;
        child.material.opacity = darkMatter ? (child.isPoints ? 0.9 : 0.42) : (child.isPoints ? 0.62 : compact ? 0.12 : 0.17);
      });
    },
    dispose() {
      window.removeEventListener("aahana-universe-layer", onLayer);
      disposable.forEach((object) => {
        object.parent?.remove(object);
        object.traverse?.((child) => {
          child.geometry?.dispose?.();
          const materials = Array.isArray(child.material) ? child.material : child.material ? [child.material] : [];
          materials.forEach((material) => material.dispose());
        });
      });
    },
  };
}
