"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import styles from "./bii-companion.module.css";
import { canAnimateBiiRenderer, failBiiRenderer, handleBiiRendererContextLoss, shouldRenderBiiFrame } from "./bii-renderer-lifecycle.mjs";
import { createBiiRendererCleanup, createBiiWebGLResourceDisposer, disposeBiiSceneResources } from "./bii-renderer-cleanup.mjs";
import { getBiiExpressionPose, getBiiMotionFrame } from "./bii-motion.mjs";

/** Bii is a soft, friendly bee character. Preserve a clear bee silhouette. */
export default function BiiThreeDArtwork({ state = "idle", expression = null, fallback, reducedMotion = false }) {
  const hostRef = useRef(null);
  const stateRef = useRef(state);
  const reducedMotionRef = useRef(reducedMotion);
  const expressionRef = useRef(expression);
  stateRef.current = state;
  reducedMotionRef.current = reducedMotion;
  expressionRef.current = expression;
  const [webglFailed, setWebglFailed] = useState(false);
  const drawRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(27, 1, 0.1, 40);
    camera.position.set(0, 0, 8.25);
    const stage = new THREE.Group();
    stage.position.y = -0.02;
    scene.add(stage);

    scene.add(new THREE.HemisphereLight(0xfff8ff, 0x4b315e, 1.65));
    const key = new THREE.DirectionalLight(0xfff0dc, 2.0);
    key.position.set(-3.5, 4.5, 5);
    scene.add(key);
    const fill = new THREE.PointLight(0xc4a0ff, 10, 15);
    fill.position.set(2.8, 0.7, -2.2);
    scene.add(fill);
    const edge = new THREE.PointLight(0xffdfb2, 3.5, 12);
    edge.position.set(-2.5, -2, 2.5);
    scene.add(edge);
    const softFront = new THREE.PointLight(0xffd9a0, 2.4, 9);
    softFront.position.set(0, 0.4, 4.5);
    scene.add(softFront);
    const rimLight = new THREE.DirectionalLight(0xb994ff, 1.35);
    rimLight.position.set(3.5, 2.4, -3.5);
    scene.add(rimLight);

    const furGold = new THREE.MeshPhysicalMaterial({ color: 0xf2a92f, roughness: 0.88, sheen: 0.42, sheenColor: 0xffd58a, sheenRoughness: 0.9 });
    const furGoldLight = new THREE.MeshPhysicalMaterial({ color: 0xffc34f, roughness: 0.86, sheen: 0.5, sheenColor: 0xffe0a0, sheenRoughness: 0.88 });
    const furPlum = new THREE.MeshPhysicalMaterial({ color: 0x39213e, roughness: 0.9, sheen: 0.28, sheenColor: 0x9d75b2, sheenRoughness: 0.95 });
    const faceMaterial = new THREE.MeshPhysicalMaterial({ color: 0xffbd48, roughness: 0.82, clearcoat: 0.12, clearcoatRoughness: 0.8 });
    const faceFur = new THREE.MeshPhysicalMaterial({ color: 0xffc34f, roughness: 0.86, sheen: 0.5, sheenColor: 0xffe0a0, sheenRoughness: 0.9 });
    const harnessMaterial = new THREE.MeshPhysicalMaterial({ color: 0x382344, roughness: 0.36, metalness: 0.28, clearcoat: 0.7 });
    const metalMaterial = new THREE.MeshStandardMaterial({ color: 0xb99bd5, metalness: 0.78, roughness: 0.24 });
    const lensMaterial = new THREE.MeshPhysicalMaterial({ color: 0x291b42, roughness: 0.16, metalness: 0.35, clearcoat: 1 });
    const wingMaterial = new THREE.MeshPhysicalMaterial({ color: 0xe4c8ff, roughness: 0.22, metalness: 0.04, transparent: true, opacity: 0.46, thickness: 0.045, side: THREE.DoubleSide, depthWrite: false, clearcoat: 0.8 });
    const veinMaterial = new THREE.MeshBasicMaterial({ color: 0xe7d3ff, transparent: true, opacity: 0.82, depthWrite: false });
    const eyeMaterial = new THREE.MeshPhysicalMaterial({ color: 0x24182b, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08 });
    const eyeCatchlight = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const goldHighlight = new THREE.MeshBasicMaterial({ color: 0xffe5ad, transparent: true, opacity: 0.62 });
    const whiteMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const browMaterial = new THREE.MeshStandardMaterial({ color: 0x48253a, roughness: 0.8 });
    const mouthMaterial = new THREE.MeshStandardMaterial({ color: 0x5a293b, roughness: 0.8 });
    const cheekMaterial = new THREE.MeshBasicMaterial({ color: 0xf47d87, transparent: true, opacity: 0.38, depthWrite: false });
    const warmRimMaterial = new THREE.MeshPhysicalMaterial({ color: 0xffd06a, roughness: 0.42, metalness: 0.12, clearcoat: 0.7 });
    const pawMaterial = new THREE.MeshPhysicalMaterial({ color: 0x50304e, roughness: 0.72, sheen: 0.35, sheenColor: 0xb58ac8 });
    const shadowMaterial = new THREE.MeshBasicMaterial({ color: 0x100a1d, transparent: true, opacity: 0.16, depthWrite: false });

    const bee = new THREE.Group();
    stage.add(bee);
    // Reuse unit-sphere topology across differently scaled character details.
    // Mesh transforms preserve each sculpted shape while reducing duplicate GPU buffers.
    const sphereGeometries = new Map();
    const sphere = (parent, material, position, scale, segments = 40) => {
      const heightSegments = Math.max(24, Math.floor(segments * 0.75));
      const geometryKey = `${segments}:${heightSegments}`;
      let geometry = sphereGeometries.get(geometryKey);
      if (!geometry) {
        geometry = new THREE.SphereGeometry(1, segments, heightSegments);
        sphereGeometries.set(geometryKey, geometry);
      }
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...position); mesh.scale.set(...scale); parent.add(mesh); return mesh;
    };
    const tube = (parent, points, material, radius = 0.014) => {
      const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 8, false), material); parent.add(mesh); return mesh;
    };
    // Every fur patch shares one tiny fibre geometry. InstancedMesh keeps each patch
    // to one draw call; sharing avoids rebuilding identical GPU geometry per body part.
    const fibreGeometry = new THREE.SphereGeometry(0.012, 7, 5);
    const fur = (parent, center, radii, material, count = 620, seed = 0) => {
      // Dense, low-profile velvet fibres catch light without creating a spiky silhouette.
      const fibres = new THREE.InstancedMesh(fibreGeometry, material, count);
      const dummy = new THREE.Object3D();
      const golden = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < count; i++) {
        const y = 1 - (i / Math.max(1, count - 1)) * 2;
        const ring = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = golden * (i + seed * 17);
        const nx = Math.cos(theta) * ring, nz = Math.sin(theta) * ring;
        const normal = new THREE.Vector3(nx / radii[0], y / radii[1], nz / radii[2]).normalize();
        dummy.position.set(center[0] + nx * radii[0] * 1.006, center[1] + y * radii[1] * 1.006, center[2] + nz * radii[2] * 1.006);
        dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
        const scale = 0.72 + ((i * 13) % 11) / 30;
        dummy.scale.set(scale, scale * (0.82 + (i % 3) * 0.12), 0.62 + (i % 5) * 0.09);
        dummy.updateMatrix(); fibres.setMatrixAt(i, dummy.matrix);
      }
      fibres.instanceMatrix.needsUpdate = true;
      parent.add(fibres);
      return fibres;
    };

    // Upright plush bee silhouette: large fuzzy head, compact thorax and striped abdomen.
    const headCenter = [0, 0.48, 0.12], headRadii = [0.67, 0.64, 0.53];
    sphere(bee, faceMaterial, headCenter, headRadii, 56);
    fur(bee, headCenter, [0.665, 0.635, 0.525], faceFur, 1050, 1);
    const thoraxCenter = [0, -0.28, 0.02], thoraxRadii = [0.48, 0.49, 0.42];
    const thoraxMesh = sphere(bee, furGold, thoraxCenter, thoraxRadii, 48);
    fur(bee, thoraxCenter, [0.48, 0.49, 0.42], furGold, 560, 3);
    const abdomenCenter = [0, -0.91, -0.005], abdomenRadii = [0.53, 0.59, 0.44];
    sphere(bee, furGold, abdomenCenter, abdomenRadii, 48);
    fur(bee, abdomenCenter, [0.53, 0.59, 0.44], furGoldLight, 460, 5);
    fur(bee, [0, -0.72, 0], [0.525, 0.25, 0.438], furPlum, 390, 7);
    fur(bee, [0, -1.15, 0], [0.515, 0.19, 0.425], furPlum, 340, 11);
    // Layered anatomical transitions add overlapping volume to the plush silhouette.
    const shoulderMaterial = new THREE.MeshPhysicalMaterial({ color: 0xf6b33f, roughness: 0.82, sheen: 0.38, sheenColor: 0xffd98b, sheenRoughness: 0.92 });
    for (const side of [-1, 1]) {
      const shoulder = sphere(bee, shoulderMaterial, [side * 0.305, -0.36, 0.285], [0.235, 0.29, 0.205], 36);
      shoulder.rotation.z = -side * 0.22;
      fur(bee, [side * 0.305, -0.36, 0.285], [0.233, 0.288, 0.203], furGoldLight, 180, side + 17);
    }
    const abdomenKeelMaterial = new THREE.MeshPhysicalMaterial({ color: 0xf7b63f, roughness: 0.78, sheen: 0.44, sheenColor: 0xffdf9c, sheenRoughness: 0.88 });
    const abdomenKeel = sphere(bee, abdomenKeelMaterial, [0, -0.99, 0.365], [0.31, 0.39, 0.105], 40);
    abdomenKeel.rotation.x = -0.08;
    tube(bee, [[-0.27, -0.83, 0.427], [-0.18, -0.91, 0.463], [0, -0.94, 0.474], [0.18, -0.91, 0.463], [0.27, -0.83, 0.427]], warmRimMaterial, 0.012);
    // Sculpted raised abdomen bands share one dedicated plum stripe material.
    const abdomenStripeMaterial = new THREE.MeshPhysicalMaterial({ color: 0x6a3d50, roughness: 0.88, metalness: 0.02, sheen: 0.22 });
    for (const [y, radius, tubeRadius] of [[-0.69, 0.48, 0.052], [-1.12, 0.46, 0.048]]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(radius, tubeRadius, 12, 64), abdomenStripeMaterial);
      band.position.set(0, y, 0.015);
      band.scale.set(1.02, 0.78, 0.9);
      band.rotation.x = Math.PI / 2.35;
      bee.add(band);
    }
    // Soft sculpted shoulder and hip transitions make the body read as a plush character.

    // Soft cream muzzle pads blend the cheeks into the face for a more sculpted plush expression.
    sphere(bee, faceFur, [-0.17, 0.18, 0.565], [0.205, 0.145, 0.075], 32);
    sphere(bee, faceFur, [0.17, 0.18, 0.565], [0.205, 0.145, 0.075], 32);
    // Big expressive eyes, brows, cheeks and smile, all facing the viewer.
    const leftEye = sphere(bee, eyeMaterial, [-0.245, 0.43, 0.594], [0.105, 0.145, 0.055], 32);
    const rightEye = sphere(bee, eyeMaterial, [0.245, 0.43, 0.594], [0.105, 0.145, 0.055], 32);
    sphere(bee, whiteMaterial, [-0.278, 0.49, 0.64], [0.035, 0.045, 0.016], 16);
    sphere(bee, whiteMaterial, [0.212, 0.49, 0.64], [0.035, 0.045, 0.016], 16);
    sphere(bee, eyeCatchlight, [-0.205, 0.405, 0.646], [0.014, 0.018, 0.009], 12);
    sphere(bee, eyeCatchlight, [0.255, 0.405, 0.646], [0.014, 0.018, 0.009], 12);
    sphere(bee, goldHighlight, [-0.43, 0.69, 0.49], [0.09, 0.025, 0.012], 16);
    sphere(bee, goldHighlight, [0.43, 0.69, 0.49], [0.09, 0.025, 0.012], 16);
    const leftBrow = tube(bee, [[-0.37, 0.64, 0.57], [-0.25, 0.70, 0.60], [-0.12, 0.65, 0.58]], browMaterial, 0.027);
    const rightBrow = tube(bee, [[0.12, 0.65, 0.58], [0.25, 0.70, 0.60], [0.37, 0.64, 0.57]], browMaterial, 0.027);
    // Small warm lower-eye cushions soften the transition into the fuzzy cheek surface.
    sphere(bee, faceFur, [-0.245, 0.285, 0.574], [0.125, 0.052, 0.044], 24);
    sphere(bee, faceFur, [0.245, 0.285, 0.574], [0.125, 0.052, 0.044], 24);
    sphere(bee, cheekMaterial, [-0.43, 0.20, 0.53], [0.11, 0.055, 0.018], 20);
    sphere(bee, cheekMaterial, [0.43, 0.20, 0.53], [0.11, 0.055, 0.018], 20);
    const mouth = tube(bee, [[-0.095, 0.17, 0.64], [0, 0.105, 0.67], [0.095, 0.17, 0.64]], mouthMaterial, 0.018);

    // Plush antennae with curved stems and soft fuzzy tips.
    const antennae = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(side * 0.22, 1.0, 0.1); bee.add(pivot);
      tube(pivot, [[0, 0, 0], [side * 0.10, 0.24, 0.02], [side * 0.26, 0.39, 0.015]], furPlum, 0.045);
      sphere(pivot, furPlum, [side * 0.26, 0.39, 0.015], [0.18, 0.095, 0.10], 24);
      fur(pivot, [side * 0.26, 0.39, 0.015], [0.17, 0.09, 0.095], furPlum, 115, side + 3);
      antennae.push({ pivot, side });
    }

    // Signature twin goggles resting on the forehead, with purple lenses and metal rims.
    const goggles = new THREE.Group(); goggles.position.set(0, 0.92, 0.48); goggles.rotation.x = -0.12; bee.add(goggles);
    for (const x of [-0.235, 0.235]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.038, 12, 48), metalMaterial);
      rim.position.set(x, 0, 0.02); goggles.add(rim);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.171, 32, 24), lensMaterial);
      lens.scale.set(1, 1, 0.34); lens.position.set(x, 0, 0.025); goggles.add(lens);
      const glint = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.008, 6, 48), new THREE.MeshBasicMaterial({ color: 0xd8bdff, transparent: true, opacity: 0.7 }));
      glint.position.set(x, 0, 0.03); goggles.add(glint);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.065), metalMaterial); bridge.position.z = 0.04; goggles.add(bridge);
    // Fine lens reflections and tiny hinge rivets give the twin goggles a crafted finish.
    for (const x of [-0.235, 0.235]) {
      const reflection = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), new THREE.MeshBasicMaterial({ color: 0xd9c1ff, transparent: true, opacity: 0.22, depthWrite: false }));
      reflection.scale.set(1.25, 0.42, 0.18);
      reflection.position.set(x - 0.055, 0.075, 0.092);
      goggles.add(reflection);
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), metalMaterial);
      rivet.position.set(x + (x < 0 ? -0.19 : 0.19), -0.005, 0.055);
      goggles.add(rivet);
    }
    // The soft plum strap wraps around the crown so the goggles read correctly in profile and rear view.
    tube(goggles, [[-0.43, -0.02, -0.015], [-0.53, -0.10, -0.12], [-0.49, -0.22, -0.30], [-0.25, -0.30, -0.43], [0, -0.32, -0.47], [0.25, -0.30, -0.43], [0.49, -0.22, -0.30], [0.53, -0.10, -0.12], [0.43, -0.02, -0.015]], harnessMaterial, 0.032);
    tube(goggles, [[-0.43, 0.02, -0.01], [-0.55, -0.04, -0.04], [-0.58, -0.15, -0.05]], harnessMaterial, 0.025);
    tube(goggles, [[0.43, 0.02, -0.01], [0.55, -0.04, -0.04], [0.58, -0.15, -0.05]], harnessMaterial, 0.025);

    // Four translucent lilac wings, two on each side, with luminous branching veins.
    const createWingGeometry = (width, length, tipOffset = 0) => {
      const shape = new THREE.Shape(); shape.moveTo(0, 0);
      shape.bezierCurveTo(width * 0.12, length * 0.2, width * 0.78, length * 0.56, width * 0.46 + tipOffset, length * 0.92);
      shape.bezierCurveTo(width * 0.28, length * 1.08, -width * 0.16, length * 0.92, -width * 0.24, length * 0.62);
      shape.bezierCurveTo(-width * 0.34, length * 0.34, -width * 0.12, length * 0.12, 0, 0);
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.006, bevelSegments: 2, curveSegments: 20 });
      // Give the translucent membrane a gentle aerodynamic camber instead of a flat paddle profile.
      const positions = geometry.attributes.position;
      for (let vertex = 0; vertex < positions.count; vertex++) {
        const x = positions.getX(vertex);
        const y = positions.getY(vertex);
        const normalizedY = THREE.MathUtils.clamp(y / length, 0, 1);
        const normalizedWidth = THREE.MathUtils.clamp(Math.abs(x) / (width * 0.62), 0, 1);
        const camber = Math.sin(Math.PI * normalizedY) * (1 - normalizedWidth) * 0.028;
        positions.setZ(vertex, positions.getZ(vertex) + camber);
      }
      positions.needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.translate(0, 0, -0.006); return geometry;
    };
    const foreWingGeometry = createWingGeometry(0.49, 0.72, 0.04), rearWingGeometry = createWingGeometry(0.38, 0.58, -0.02);
    // Left/right wings share the same immutable edge topology and rim material.
    // Their individual pivots and mirrored transforms retain independent animation.
    const foreWingEdges = new THREE.EdgesGeometry(foreWingGeometry, 24);
    const rearWingEdges = new THREE.EdgesGeometry(rearWingGeometry, 24);
    const wingRimMaterial = new THREE.LineBasicMaterial({ color: 0xe9d5ff, transparent: true, opacity: 0.26 });
    const wingEdgeGeometries = [foreWingEdges, rearWingEdges];
    const wings = [];
    for (const side of [-1, 1]) {
      const root = new THREE.Group(); root.position.set(side * 0.36, -0.02, -0.22); bee.add(root);
      // Rounded hinge socket and a short leading edge make each wing feel attached to a living thorax.
      sphere(root, harnessMaterial, [side * 0.035, 0.015, 0.055], [0.105, 0.09, 0.075], 20);
      for (const [index, geometry] of [foreWingGeometry, rearWingGeometry].entries()) {
        const pivot = new THREE.Group(); pivot.position.set(side * (index ? 0.10 : 0.02), index ? -0.12 : 0.03, index ? -0.015 : 0.025); root.add(pivot);
        const wing = new THREE.Mesh(geometry, wingMaterial); wing.position.x = side * 0.05; wing.rotation.z = side * (index ? -0.34 : -0.16); wing.castShadow = true; pivot.add(wing);
        const wingRim = new THREE.Mesh(wingEdgeGeometries[index], wingRimMaterial);
        wingRim.position.copy(wing.position); wingRim.rotation.copy(wing.rotation); pivot.add(wingRim);
        const veinZ = 0.052;
        tube(pivot, [[side * 0.04, 0.01, veinZ], [side * 0.12, 0.31, veinZ], [side * 0.09, 0.67, veinZ]], veinMaterial, 0.007);
        tube(pivot, [[side * 0.10, 0.20, veinZ + 0.002], [side * 0.25, 0.34, veinZ + 0.002], [side * 0.27, 0.53, veinZ + 0.002]], veinMaterial, 0.0045);
        tube(pivot, [[side * 0.10, 0.20, veinZ + 0.002], [-side * 0.015, 0.39, veinZ + 0.002], [-side * 0.06, 0.54, veinZ + 0.002]], veinMaterial, 0.0045);
        tube(pivot, [[side * 0.12, 0.31, veinZ + 0.003], [side * 0.30, 0.43, veinZ + 0.003], [side * 0.34, 0.62, veinZ + 0.003]], veinMaterial, 0.0035);
        tube(pivot, [[side * 0.12, 0.31, veinZ + 0.003], [-side * 0.09, 0.49, veinZ + 0.003], [-side * 0.12, 0.68, veinZ + 0.003]], veinMaterial, 0.0035);
        tube(pivot, [[side * 0.08, 0.12, veinZ + 0.003], [-side * 0.02, 0.28, veinZ + 0.003], [-side * 0.12, 0.38, veinZ + 0.003]], veinMaterial, 0.0035);
        wings.push({ pivot, side, index });
      }
    }

    // A fitted plum chest harness with a softly glowing Aahana insignia.
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.29, 0.12, 2, 2, 1), harnessMaterial);
    chest.position.set(0, -0.19, 0.405); chest.rotation.x = -0.08; bee.add(chest);
    const insigniaMaterial = new THREE.MeshBasicMaterial({ color: 0xc58cff });
    // A simple luminous A-shaped character insignia, matching the supplied front/back reference.
    tube(bee, [[-0.072, -0.255, 0.516], [0, -0.115, 0.528], [0.072, -0.255, 0.516]], insigniaMaterial, 0.014);
    tube(bee, [[-0.041, -0.205, 0.524], [0.041, -0.205, 0.524]], insigniaMaterial, 0.012);
    // Rear harness pack and matching mark keep the silhouette designed from both sides.
    const backPack = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.36, 0.11, 2, 2, 1), harnessMaterial);
    backPack.position.set(0, -0.22, -0.405);
    backPack.rotation.x = 0.06;
    bee.add(backPack);
    // Raised rear panel, edge piping and fasteners make the pack read as fitted equipment.
    const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.245, 0.018, 2, 2, 1), metalMaterial);
    rearPanel.position.set(0, -0.22, -0.469);
    rearPanel.rotation.x = 0.06;
    bee.add(rearPanel);
    tube(bee, [[-0.18, -0.055, -0.468], [-0.225, -0.22, -0.468], [-0.18, -0.385, -0.468]], warmRimMaterial, 0.009);
    tube(bee, [[0.18, -0.055, -0.468], [0.225, -0.22, -0.468], [0.18, -0.385, -0.468]], warmRimMaterial, 0.009);
    for (const x of [-0.145, 0.145]) {
      for (const y of [-0.32, -0.12]) {
        const fastener = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), insigniaMaterial);
        fastener.position.set(x, y, -0.485);
        bee.add(fastener);
      }
    }
    tube(bee, [[-0.075, -0.285, -0.49], [0, -0.145, -0.50], [0.075, -0.285, -0.49]], insigniaMaterial, 0.015);
    tube(bee, [[-0.043, -0.235, -0.476], [0.043, -0.235, -0.476]], insigniaMaterial, 0.012);
    const logoGlow = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.025, 0.012), insigniaMaterial);
    logoGlow.position.set(0, -0.035, -0.474);
    bee.add(logoGlow);
    tube(bee, [[-0.29, -0.05, 0.40], [-0.39, -0.27, 0.37], [-0.34, -0.48, 0.32]], harnessMaterial, 0.045);
    tube(bee, [[0.29, -0.05, 0.40], [0.39, -0.27, 0.37], [0.34, -0.48, 0.32]], harnessMaterial, 0.045);
    for (const side of [-1, 1]) {
      // Layered plush arms: a soft golden forearm flows into a rounded plum paw.
      const arm = sphere(bee, furPlum, [side * 0.49, -0.43, 0.13], [0.17, 0.24, 0.18], 28);
      fur(bee, [side * 0.49, -0.43, 0.13], [0.17, 0.24, 0.18], furPlum, 145, side + 8);
      const forearmCenter = [side * 0.555, -0.565, 0.205];
      sphere(bee, furGoldLight, forearmCenter, [0.115, 0.17, 0.125], 28);
      fur(bee, forearmCenter, [0.114, 0.168, 0.124], furGoldLight, 105, side + 21);
      const pawCenter = [side * 0.59, -0.705, 0.235];
      sphere(bee, pawMaterial, pawCenter, [0.135, 0.115, 0.13], 28);
      // Two subtle rounded digits keep the hand readable without a sharp/clawed silhouette.
      for (const digit of [-1, 1]) {
        const digitCenter = [side * 0.59 + digit * 0.072, -0.755, 0.285];
        sphere(bee, pawMaterial, digitCenter, [0.052, 0.068, 0.064], 20);
      }
      // Feet gain a soft instep and three small toe pads, all in the muted plum palette.
      const legCenter = [side * 0.24, -1.48, 0.08];
      const leg = sphere(bee, furPlum, legCenter, [0.19, 0.20, 0.22], 28);
      // Canonical paired-leg fur placement is preserved for the existing model contract:
      // fur(bee, [side * 0.24, -1.48, 0.08], [0.19, 0.20, 0.22], furPlum, 130, side + 13);
      fur(bee, legCenter, [0.19, 0.20, 0.22], furPlum, 130, side + 13);
      const footCenter = [side * 0.25, -1.625, 0.19];
      sphere(bee, pawMaterial, footCenter, [0.17, 0.105, 0.20], 24);
      for (const toe of [-1, 0, 1]) {
        sphere(bee, pawMaterial, [side * 0.25 + toe * 0.085, -1.665, 0.315], [0.064, 0.062, 0.075], 16);
      }
    }

    const aura = new THREE.Mesh(
      new THREE.SphereGeometry(1.92, 32, 24),
      new THREE.MeshBasicMaterial({ color: 0xc9a7fa, transparent: true, opacity: 0.045, depthWrite: false })
    );
    aura.scale.set(0.95, 1.12, 0.55);
    stage.add(aura);

     renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.setAttribute("aria-hidden", "true");
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    host.appendChild(renderer.domElement);

    let frame = 0;
    let animationStartAt = null;
    let animationBaseFrame = 0;
    let lastFrameAt = null;
    let raf = 0;
    let visible = true;
    let disposed = false;
    let contextLost = false;
    let renderFailed = false;
    const disposeScene = () => disposeBiiSceneResources(scene);
    // Context loss and React unmount share this one-shot disposer. Without it,
    // the later unmount would dispose the same scene and renderer a second time.
    const disposeResources = createBiiWebGLResourceDisposer({ renderer, disposeScene });
    let cleanupRenderer = null;
    const stopLoop = () => {
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
      // Pause the character clock while hidden/off-screen or under reduced motion.
      // Resume from the last rendered frame instead of jumping forward by wall time.
      animationStartAt = null;
      lastFrameAt = null;
    };
    const draw = (advance = false) => {
      if (disposed || contextLost) return;
      const currentState = stateRef.current;
      if (advance && !reducedMotionRef.current && animationStartAt !== null) frame = animationBaseFrame + Math.max(0, (lastFrameAt - animationStartAt) / 1000);
      const pose = getBiiMotionFrame(currentState, frame, { reducedMotion: reducedMotionRef.current });
      stage.position.y = pose.y;
      stage.rotation.set(pose.rotationX, pose.rotationY, pose.rotationZ);
      bee.rotation.set(pose.rotationX * 0.35, pose.rotationY, pose.rotationZ);
      bee.position.x = pose.x;
      const breath = pose.breathing || 0;
      thoraxMesh.scale.set(0.48 * (1 + breath), 0.49 * (1 + breath * 0.72), 0.42 * (1 + breath));
      const flap = Math.sin(frame * Math.max(1, pose.wingSpeed)) * pose.wingAmplitude;
      const expressionPose = getBiiExpressionPose(expressionRef.current || pose.expression);
      const blinkPhase = frame % 4.8;
      const blink = blinkPhase > 4.55 && blinkPhase < 4.78 ? Math.max(0.08, Math.abs(blinkPhase - 4.665) / 0.115) : 1;
      leftEye.scale.y = 0.145 * expressionPose.leftEyeScale * blink;
      rightEye.scale.y = 0.145 * expressionPose.rightEyeScale * blink;
      leftEye.position.y = 0.43 + expressionPose.leftEyeOffsetY;
      rightEye.position.y = 0.43 + expressionPose.rightEyeOffsetY;
      // Facial features use restrained, sculpted offsets so every expression stays recognisably Bii.
      const browLift = expressionPose.browLift + Math.sin(frame * 0.82) * 0.004;
      leftBrow.position.y = browLift;
      rightBrow.position.y = browLift;
      leftBrow.rotation.z = expressionPose.leftBrowTilt;
      rightBrow.rotation.z = expressionPose.rightBrowTilt;
      mouth.scale.set(expressionPose.mouthScaleX, expressionPose.mouthScaleY, 1);
      cheekMaterial.opacity = expressionPose.cheekOpacity;
      wings.forEach(({ pivot, side, index }) => {
        const phase = frame * Math.max(1, pose.wingSpeed) - index * 0.38 - (side > 0 ? 0.12 : 0);
        pivot.rotation.z = side * (Math.sin(phase) * pose.wingAmplitude * (index ? 0.82 : 1) + pose.wingPitch);
        pivot.rotation.y = side * (0.06 + Math.sin(phase) * 0.12);
        pivot.rotation.x = Math.cos(phase * 0.72) * 0.045;
      });
      antennae.forEach(({ pivot, side }) => {
        pivot.rotation.z = side * pose.antennaSway;
      });
      bee.rotation.y += Math.sin(frame * 0.4) * 0.012;
      aura.material.opacity = currentState === "success" ? 0.075 : currentState === "recovery" ? 0.03 : 0.045;
      try {
        renderer.render(scene, camera);
      } catch {
        if (renderFailed || disposed || contextLost) return;
        renderFailed = true;
        contextLost = true;
        failBiiRenderer({
          markFailed: () => setWebglFailed(true),
          stopLoop,
          drawRef,
          disposeResources,
        });
        cleanupRenderer?.();
      }
    };
    const animate = (timestamp) => {
      raf = 0;
      if (!canAnimateBiiRenderer({ disposed, contextLost, reducedMotion: reducedMotionRef.current, documentHidden: document.hidden, visible })) return;
      if (animationStartAt === null) {
        animationStartAt = timestamp;
        animationBaseFrame = frame;
      }
      if (shouldRenderBiiFrame(timestamp, lastFrameAt)) {
        lastFrameAt = timestamp;
        draw(true);
      }
      if (canAnimateBiiRenderer({ disposed, contextLost, reducedMotion: reducedMotionRef.current, documentHidden: document.hidden, visible })) {
        raf = window.requestAnimationFrame(animate);
      }
    };
    const startLoop = () => {
      if (!raf && canAnimateBiiRenderer({ disposed, contextLost, reducedMotion: reducedMotionRef.current, documentHidden: document.hidden, visible })) raf = window.requestAnimationFrame(animate);
    };
    // A lost context intentionally falls back to the static SVG for this mount.
    // A fresh mount creates a new renderer; restoration never revives a disposed context.
    const handleContextLost = (event) => {
      event.preventDefault();
      if (contextLost || disposed) return;
      contextLost = true;
      handleBiiRendererContextLoss({
        stopLoop,
        clearDraw: () => { lastFrameAt = null; drawRef.current = null; },
        disposeResources,
        markFailed: () => setWebglFailed(true),
      });
      // Context loss ends this mount's WebGL lifecycle; release observers and listeners too.
      cleanupRenderer?.();
    };
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost, false);
    const resize = () => {
      if (contextLost || disposed) return;
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      draw(false);
    };
    const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
    if (resizeObserver) resizeObserver.observe(host);
    else window.addEventListener("resize", resize);
    const intersectionObserver = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible) { draw(false); startLoop(); } else stopLoop();
    });
    intersectionObserver?.observe(host);
    const handleVisibilityChange = () => { if (document.hidden) stopLoop(); else { draw(false); startLoop(); } };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    const refresh = () => { draw(false); if (reducedMotionRef.current) stopLoop(); else startLoop(); };
    cleanupRenderer = createBiiRendererCleanup({
      markDisposed: () => { disposed = true; },
      stopLoop,
      drawRef,
      resizeObserver,
      intersectionObserver,
      windowTarget: window,
      documentTarget: document,
      onWindowResize: resize,
      onVisibilityChange: handleVisibilityChange,
      renderer,
      onContextLost: handleContextLost,
      disposeResources,
    });
    drawRef.current = refresh;
    resize();
    if (contextLost || disposed) return cleanupRenderer;
    refresh();
    return cleanupRenderer;
  }, []);

  useEffect(() => { drawRef.current?.(); }, [state, expression, reducedMotion]);
  if (webglFailed) return fallback || null;
  return <div ref={hostRef} className={styles.threeArtwork} role="img" aria-label="Bii, Aahana's three-dimensional bee companion" />;
}
