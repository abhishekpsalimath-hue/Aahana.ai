"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import styles from "./bii-companion.module.css";
import { canAnimateBiiRenderer, failBiiRenderer, shouldRenderBiiFrame } from "./bii-renderer-lifecycle.mjs";
import { createBiiRendererCleanup, createBiiWebGLResourceDisposer, disposeBiiSceneResources } from "./bii-renderer-cleanup.mjs";
import { getBiiMotionFrame } from "./bii-motion.mjs";

/** Bii is a soft, friendly bee character. Preserve a clear bee silhouette. */
export default function BiiThreeDArtwork({ state = "idle", fallback, reducedMotion = false }) {
  const hostRef = useRef(null);
  const stateRef = useRef(state);
  const reducedMotionRef = useRef(reducedMotion);
  stateRef.current = state;
  reducedMotionRef.current = reducedMotion;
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
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
    camera.position.set(0, 0, 8);
    const stage = new THREE.Group();
    stage.position.x = -0.36;
    scene.add(stage);

    scene.add(new THREE.HemisphereLight(0xfff8ff, 0x4b315e, 1.65));
    const key = new THREE.DirectionalLight(0xfff0dc, 2.0);
    key.position.set(-3.5, 4.5, 5);
    scene.add(key);
    const fill = new THREE.PointLight(0xc4a0ff, 8, 15);
    fill.position.set(2.8, 0.7, -2.2);
    scene.add(fill);
    const edge = new THREE.PointLight(0xffdfb2, 3.5, 12);
    edge.position.set(-2.5, -2, 2.5);
    scene.add(edge);

    const pearl = new THREE.MeshPhysicalMaterial({
      color: 0xfff5ec, roughness: 0.4, metalness: 0.015,
      clearcoat: 0.42, clearcoatRoughness: 0.3, iridescence: 0.12,
      iridescenceIOR: 1.28, iridescenceThicknessRange: [180, 360],
    });
    const amethyst = new THREE.MeshPhysicalMaterial({
      color: 0xcbb4e3, roughness: 0.4, metalness: 0.025,
      clearcoat: 0.42, clearcoatRoughness: 0.3,
    });
    const honey = new THREE.MeshPhysicalMaterial({
      color: 0xe8bd78, metalness: 0.12, roughness: 0.4, clearcoat: 0.35,
    });
    const deepPlum = new THREE.MeshStandardMaterial({ color: 0x59445d, roughness: 0.48, metalness: 0.01 });
    const wingMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xf0e8ff, roughness: 0.24, metalness: 0,
      transparent: true, opacity: 0.52, thickness: 0.06,
      side: THREE.DoubleSide, depthWrite: false,
    });
    const veinMaterial = new THREE.MeshBasicMaterial({ color: 0xdcc9f3, transparent: true, opacity: 0.55, depthWrite: false });
    const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0x302538, roughness: 0.32 });
    const cheekMaterial = new THREE.MeshBasicMaterial({ color: 0xe8aebc, transparent: true, opacity: 0.3, depthWrite: false });
    const highlightMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const bee = new THREE.Group();
    stage.add(bee);
    const sphere = (parent, material, position, scale, segments = 40) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, segments, Math.max(24, Math.floor(segments * 0.75))), material);
      mesh.position.set(...position);
      mesh.scale.set(...scale);
      parent.add(mesh);
      return mesh;
    };
    const tube = (parent, points, material, radius = 0.014) => {
      const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 8, false), material);
      parent.add(mesh);
      return mesh;
    };

    // Soft, slightly oversized pearl head, compact lavender thorax, tapered honey abdomen.
    sphere(bee, pearl, [-0.53, 0.015, 0.2], [0.49, 0.47, 0.43], 48);
    sphere(bee, amethyst, [0.12, -0.015, 0.015], [0.42, 0.39, 0.36], 48);
    sphere(bee, honey, [0.84, -0.005, -0.015], [0.7, 0.37, 0.34], 48);

    const stripeMaterial = new THREE.MeshStandardMaterial({ color: 0x705b70, roughness: 0.48, metalness: 0.01 });
    const stripeA = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 12, 64), stripeMaterial);
    stripeA.rotation.y = Math.PI / 2;
    stripeA.position.set(0.64, -0.005, -0.005);
    bee.add(stripeA);
    const stripeB = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.042, 12, 64), stripeMaterial);
    stripeB.rotation.y = Math.PI / 2;
    stripeB.position.set(1.0, -0.005, -0.005);
    bee.add(stripeB);
    const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.27, 24), honey);
    stinger.rotation.z = -Math.PI / 2;
    stinger.position.set(1.48, -0.005, 0);
    bee.add(stinger);

    // Friendly face: rounded eyes, tiny catchlights, warm cheeks and a small smile.
    const leftEye = sphere(bee, eyeMaterial, [-0.68, 0.105, 0.59], [0.064, 0.088, 0.034], 24);
    const rightEye = sphere(bee, eyeMaterial, [-0.39, 0.105, 0.59], [0.064, 0.088, 0.034], 24);
    sphere(bee, highlightMaterial, [-0.70, 0.14, 0.621], [0.021, 0.026, 0.012], 16);
    sphere(bee, highlightMaterial, [-0.41, 0.14, 0.621], [0.021, 0.026, 0.012], 16);
    sphere(bee, cheekMaterial, [-0.76, -0.105, 0.535], [0.075, 0.038, 0.018], 20);
    sphere(bee, cheekMaterial, [-0.30, -0.105, 0.535], [0.075, 0.038, 0.018], 20);
    tube(bee, [[-0.62, -0.145, 0.59], [-0.535, -0.205, 0.61], [-0.45, -0.145, 0.59]], deepPlum, 0.012);

    // Curved antennae sit on small pivots so their idle movement feels organic.
    const antennae = [];
    for (const side of [-1, 1]) {
      const x = -0.54 + side * 0.14;
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.39, 0.2);
      bee.add(pivot);
      tube(pivot, [[0, 0, 0], [side * 0.05, 0.23, -0.01], [side * 0.16, 0.37, -0.02]], honey, 0.016);
      sphere(pivot, honey, [side * 0.16, 0.37, -0.02], [0.04, 0.04, 0.04], 16);
      antennae.push({ pivot, side });
    }

    // Delicate sculpted membrane: a tapered, gently asymmetric wing with a softly raised rim.
    const createWingGeometry = (width, length, tipOffset = 0) => {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.bezierCurveTo(width * 0.12, length * 0.2, width * 0.78, length * 0.56, width * 0.46 + tipOffset, length * 0.92);
      shape.bezierCurveTo(width * 0.28, length * 1.08, -width * 0.16, length * 0.92, -width * 0.24, length * 0.62);
      shape.bezierCurveTo(-width * 0.34, length * 0.34, -width * 0.12, length * 0.12, 0, 0);
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.006, bevelSegments: 2, curveSegments: 18 });
      geometry.translate(0, 0, -0.006);
      return geometry;
    };
    // Front and rear wings articulate independently; the rear pair trails softly.
    const foreWingGeometry = createWingGeometry(0.42, 0.62, 0.035);
    const rearWingGeometry = createWingGeometry(0.31, 0.42, -0.015);
    const wings = [];
    for (const side of [-1, 1]) {
      const root = new THREE.Group();
      root.position.set(0.04, 0.29, side * 0.16);
      bee.add(root);

      const forePivot = new THREE.Group();
      forePivot.position.set(0.04, 0.08, 0);
      root.add(forePivot);
      const foreWing = new THREE.Mesh(foreWingGeometry, wingMaterial);
      foreWing.position.set(0.09, 0.015, side * 0.045);
      foreWing.rotation.z = side * -0.25;
      forePivot.add(foreWing);
      tube(forePivot, [[0.09, 0, side * 0.085], [0.11, 0.30, side * 0.085], [0.08, 0.65, side * 0.085]], veinMaterial, 0.006);
      tube(forePivot, [[0.09, 0.04, side * 0.085], [0.20, 0.22, side * 0.085], [0.24, 0.43, side * 0.085], [0.19, 0.60, side * 0.085]], veinMaterial, 0.005);
      tube(forePivot, [[0.20, 0.22, side * 0.085], [0.31, 0.31, side * 0.085], [0.34, 0.43, side * 0.085]], veinMaterial, 0.004);
      tube(forePivot, [[0.20, 0.22, side * 0.085], [0.09, 0.35, side * 0.085], [0.02, 0.48, side * 0.085]], veinMaterial, 0.004);

      const rearPivot = new THREE.Group();
      rearPivot.position.set(0.28, 0.04, side * 0.025);
      root.add(rearPivot);
      const rearWing = new THREE.Mesh(rearWingGeometry, wingMaterial);
      rearWing.position.set(0.07, 0.015, 0);
      rearWing.rotation.z = side * 0.2;
      rearPivot.add(rearWing);
      tube(rearPivot, [[0.07, 0.02, 0.015], [0.09, 0.18, 0.015], [0.06, 0.40, 0.015]], veinMaterial, 0.005);
      tube(rearPivot, [[0.09, 0.18, 0.015], [0.17, 0.27, 0.015], [0.18, 0.34, 0.015]], veinMaterial, 0.004);

      wings.push({ forePivot, rearPivot, side });
    }

    // Six fine legs fan into distinct front-view silhouettes instead of overlapping in depth.
    for (const [index, x] of [-0.02, 0.28, 0.58].entries()) {
      for (const side of [-1, 1]) {
        const spread = 0.045 + index * 0.018;
        tube(bee, [
          [x + side * spread * 0.45, -0.28, side * 0.13],
          [x + 0.07 + side * spread, -0.46, side * 0.2],
          [x + 0.19 + side * spread * 1.35, -0.57, side * 0.24],
        ], deepPlum, 0.014);
      }
    }

    const aura = new THREE.Mesh(
      new THREE.SphereGeometry(1.58, 32, 24),
      new THREE.MeshBasicMaterial({ color: 0xc9a7fa, transparent: true, opacity: 0.045, depthWrite: false })
    );
    aura.scale.set(1.25, 0.9, 0.55);
    stage.add(aura);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.setAttribute("aria-hidden", "true");
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    host.appendChild(renderer.domElement);

    let frame = 0;
    let animationStartAt = null;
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
    const stopLoop = () => { if (raf) window.cancelAnimationFrame(raf); raf = 0; };
    const draw = (advance = false) => {
      if (disposed || contextLost) return;
      const currentState = stateRef.current;
      if (advance && !reducedMotionRef.current && animationStartAt !== null) frame = Math.max(0, (lastFrameAt - animationStartAt) / 1000);
      const pose = getBiiMotionFrame(currentState, frame, { reducedMotion: reducedMotionRef.current });
      stage.position.y = pose.y;
      stage.rotation.set(pose.rotationX, pose.rotationY, pose.rotationZ);
      bee.rotation.set(pose.rotationX * 0.35, pose.rotationY, pose.rotationZ);
      bee.position.x = pose.x;
      const flap = Math.sin(frame * Math.max(1, pose.wingSpeed)) * pose.wingAmplitude;
      const blinkPhase = frame % 4.8;
      const blink = blinkPhase > 4.55 && blinkPhase < 4.78 ? Math.max(0.08, Math.abs(blinkPhase - 4.665) / 0.115) : 1;
      leftEye.scale.y = 0.088 * blink;
      rightEye.scale.y = 0.088 * blink;
      wings.forEach(({ forePivot, rearPivot, side }) => {
        const rearFlap = Math.sin(frame * Math.max(1, pose.wingSpeed) - 0.42) * pose.wingAmplitude * 0.72;
        const sidePhase = side === 1 ? 0.11 : -0.07;
        const sideAmplitude = side === 1 ? 1 : 0.88;
        forePivot.rotation.z = side * (-0.2 + flap * sideAmplitude + sidePhase);
        forePivot.rotation.x = side * (flap * 0.13 + pose.wingPitch);
        forePivot.rotation.y = side * (0.035 + pose.wingPitch * 0.65);
        rearPivot.rotation.z = side * (0.12 + rearFlap * (side === 1 ? 0.92 : 0.82));
        rearPivot.rotation.x = -side * (rearFlap * 0.09 + pose.wingPitch * 0.5);
        rearPivot.rotation.y = -side * pose.wingPitch * 0.35;
      });
      antennae.forEach(({ pivot, side }) => {
        pivot.rotation.z = side * pose.antennaSway;
      });
      bee.rotation.y += Math.sin(frame * 0.4) * 0.01;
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
      }
    };
    const animate = (timestamp) => {
      raf = 0;
      if (!canAnimateBiiRenderer({ disposed, contextLost, reducedMotion: reducedMotionRef.current, documentHidden: document.hidden, visible })) return;
      if (animationStartAt === null) animationStartAt = timestamp;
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
      stopLoop();
      lastFrameAt = null;
      drawRef.current = null;
      disposeResources();
      setWebglFailed(true);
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
    resize();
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
    drawRef.current = refresh;
    refresh();

    return createBiiRendererCleanup({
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
  }, []);

  useEffect(() => { drawRef.current?.(); }, [state, reducedMotion]);
  if (webglFailed) return fallback || null;
  return <div ref={hostRef} className={styles.threeArtwork} role="img" aria-label="Bii, Aahana's three-dimensional bee companion" />;
}
