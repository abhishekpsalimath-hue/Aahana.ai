"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import styles from "./bii-companion.module.css";
import { canAnimateBiiRenderer } from "./bii-renderer-lifecycle.mjs";
import { getBiiMotionFrame } from "./bii-motion.mjs";

/**
 * Bii is Aahana's bee character. Keep the bee silhouette unmistakable:
 * head, striped abdomen, two translucent wings, antennae, face and six legs.
 * Activity motion is driven by real host lifecycle state, never by a fake task.
 */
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
    stage.position.x = -0.42;
    scene.add(stage);

    scene.add(new THREE.HemisphereLight(0xfff8ff, 0x4b315e, 1.8));
    const key = new THREE.DirectionalLight(0xfff0dc, 2.25);
    key.position.set(-3.5, 4.5, 5);
    scene.add(key);
    const fill = new THREE.PointLight(0xc4a0ff, 10, 15);
    fill.position.set(2.8, 0.7, -2.2);
    scene.add(fill);
    const edge = new THREE.PointLight(0xffdfb2, 5, 12);
    edge.position.set(-2.5, -2, 2.5);
    scene.add(edge);

    const pearl = new THREE.MeshPhysicalMaterial({
      color: 0xfff3e8, roughness: 0.34, metalness: 0.04,
      clearcoat: 0.72, clearcoatRoughness: 0.22, iridescence: 0.2,
      iridescenceIOR: 1.32, iridescenceThicknessRange: [180, 420],
    });
    const amethyst = new THREE.MeshPhysicalMaterial({
      color: 0xc4a8dc, roughness: 0.34, metalness: 0.08,
      clearcoat: 0.72, clearcoatRoughness: 0.22,
    });
    const gold = new THREE.MeshPhysicalMaterial({
      color: 0xe3b86f, metalness: 0.28, roughness: 0.34, clearcoat: 0.55,
    });
    const deepPlum = new THREE.MeshStandardMaterial({ color: 0x59445d, roughness: 0.42, metalness: 0.04 });
    const wingMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xe8dcff, roughness: 0.16, metalness: 0.08, transmission: 0.42,
      transparent: true, opacity: 0.68, thickness: 0.12, clearcoat: 1,
      side: THREE.DoubleSide, depthWrite: false,
    });
    const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0x302538, roughness: 0.24 });
    const cheekMaterial = new THREE.MeshBasicMaterial({ color: 0xe8aebc, transparent: true, opacity: 0.34, depthWrite: false });
    const highlightMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const bee = new THREE.Group();
    stage.add(bee);

    const sphere = (parent, material, position, scale, segments = 36) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, segments, Math.max(20, Math.floor(segments * 0.75))), material);
      mesh.position.set(...position);
      mesh.scale.set(...scale);
      parent.add(mesh);
      return mesh;
    };

    // Head, thorax and the unmistakable tapered bee abdomen.
    sphere(bee, pearl, [-0.48, -0.02, 0.18], [0.43, 0.42, 0.4], 48);
    sphere(bee, amethyst, [0.12, -0.035, 0], [0.48, 0.43, 0.39], 48);
    sphere(bee, gold, [0.86, -0.015, -0.015], [0.73, 0.4, 0.37], 48);

    // Two curved plum bands wrap the abdomen, making the bee identity legible.
    const stripeMaterial = new THREE.MeshStandardMaterial({ color: 0x6b526b, roughness: 0.4, metalness: 0.05 });
    const stripeA = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.052, 12, 64), stripeMaterial);
    stripeA.rotation.y = Math.PI / 2;
    stripeA.scale.set(1, 1, 0.93);
    stripeA.position.set(0.64, -0.015, -0.005);
    bee.add(stripeA);
    const stripeB = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.047, 12, 64), stripeMaterial);
    stripeB.rotation.y = Math.PI / 2;
    stripeB.scale.set(1, 1, 0.92);
    stripeB.position.set(1.02, -0.012, -0.005);
    bee.add(stripeB);

    // Small tapered stinger at the end of the abdomen.
    const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 24), gold);
    stinger.rotation.z = -Math.PI / 2;
    stinger.position.set(1.55, -0.015, 0);
    bee.add(stinger);

    // Expressive face oriented toward the viewer.
    sphere(bee, eyeMaterial, [-0.61, 0.095, 0.535], [0.066, 0.095, 0.035], 24);
    sphere(bee, eyeMaterial, [-0.34, 0.095, 0.535], [0.066, 0.095, 0.035], 24);
    sphere(bee, highlightMaterial, [-0.63, 0.13, 0.566], [0.021, 0.027, 0.012], 16);
    sphere(bee, highlightMaterial, [-0.36, 0.13, 0.566], [0.021, 0.027, 0.012], 16);
    sphere(bee, cheekMaterial, [-0.69, -0.105, 0.49], [0.075, 0.035, 0.018], 20);
    sphere(bee, cheekMaterial, [-0.22, -0.105, 0.49], [0.075, 0.035, 0.018], 20);
    const smileCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.58, -0.14, 0.555),
      new THREE.Vector3(-0.475, -0.235, 0.57),
      new THREE.Vector3(-0.36, -0.14, 0.555)
    );
    bee.add(new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 18, 0.014, 8, false), deepPlum));

    // Antennae: two fine curved stems with soft rounded tips.
    for (const side of [-1, 1]) {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-0.58 + side * 0.12, 0.34, 0.2),
        new THREE.Vector3(-0.7 + side * 0.23, 0.72, 0.18),
        new THREE.Vector3(-0.78 + side * 0.3, 0.76, 0.18)
      );
      bee.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.018, 8, false), gold));
      sphere(bee, gold, [-0.78 + side * 0.3, 0.76, 0.18], [0.045, 0.045, 0.045], 16);
    }

    // Four translucent wings in two articulated pairs.
    const wingGeometry = new THREE.SphereGeometry(1, 32, 20);
    const wings = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(0.08, 0.29, side * 0.17);
      bee.add(pivot);
      const wing = new THREE.Mesh(wingGeometry, wingMaterial);
      wing.position.set(0.16, 0.38, side * 0.045);
      wing.scale.set(0.23, 0.53, 0.055);
      wing.rotation.z = side * -0.28;
      pivot.add(wing);
      const rearWing = new THREE.Mesh(wingGeometry, wingMaterial);
      rearWing.position.set(0.43, 0.26, side * 0.025);
      rearWing.scale.set(0.17, 0.37, 0.045);
      rearWing.rotation.z = side * 0.22;
      pivot.add(rearWing);
      wings.push({ pivot, side });
    }

    // Six delicate legs, three pairs, tucked below the thorax and abdomen.
    for (const x of [-0.02, 0.3, 0.62]) {
      for (const side of [-1, 1]) {
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(x, -0.28, side * 0.13),
          new THREE.Vector3(x + 0.08, -0.5, side * 0.22),
          new THREE.Vector3(x + 0.2, -0.58, side * 0.25)
        );
        bee.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.018, 7, false), deepPlum));
      }
    }

    // Restrained pearl aura, not a replacement for the bee silhouette.
    const aura = new THREE.Mesh(
      new THREE.SphereGeometry(1.62, 32, 24),
      new THREE.MeshBasicMaterial({ color: 0xc9a7fa, transparent: true, opacity: 0.055, depthWrite: false })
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
    let raf = 0;
    let visible = true;
    let disposed = false;
    let contextLost = false;
    const disposeScene = () => {
      scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
    };
    const stopLoop = () => {
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
    };
    const draw = (advance = false) => {
      if (disposed || contextLost) return;
      const currentState = stateRef.current;
      if (advance && !reducedMotionRef.current) frame += 0.016;
      const pose = getBiiMotionFrame(currentState, frame, { reducedMotion: reducedMotionRef.current });
      stage.position.y = pose.y;
      stage.rotation.set(pose.rotationX, pose.rotationY, pose.rotationZ);
      bee.rotation.set(pose.rotationX * 0.35, pose.rotationY, pose.rotationZ);
      bee.position.x = pose.x;
      const flap = Math.sin(frame * Math.max(1, pose.wingSpeed)) * pose.wingAmplitude;
      wings.forEach(({ pivot, side }) => {
        pivot.rotation.z = side * (-0.24 + flap);
        pivot.rotation.x = side * flap * 0.18;
      });
      bee.rotation.y += Math.sin(frame * 0.4) * 0.012;
      aura.material.opacity = currentState === "success" ? 0.085 : currentState === "recovery" ? 0.035 : 0.055;
      renderer.render(scene, camera);
    };
    const animate = () => {
      raf = 0;
      if (!canAnimateBiiRenderer({ disposed, contextLost, reducedMotion: reducedMotionRef.current, documentHidden: document.hidden, visible })) return;
      draw(true);
      raf = window.requestAnimationFrame(animate);
    };
    const startLoop = () => {
      if (!raf && canAnimateBiiRenderer({ disposed, contextLost, reducedMotion: reducedMotionRef.current, documentHidden: document.hidden, visible })) {
        raf = window.requestAnimationFrame(animate);
      }
    };
    const handleContextLost = (event) => {
      event.preventDefault();
      if (contextLost || disposed) return;
      contextLost = true;
      stopLoop();
      drawRef.current = null;
      setWebglFailed(true);
      renderer.domElement.remove();
      renderer.dispose();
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
    const handleVisibilityChange = () => {
      if (document.hidden) stopLoop();
      else { draw(false); startLoop(); }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    const refresh = () => {
      draw(false);
      if (reducedMotionRef.current) stopLoop();
      else startLoop();
    };
    drawRef.current = refresh;
    refresh();

    return () => {
      disposed = true;
      stopLoop();
      drawRef.current = null;
      resizeObserver?.disconnect();
      if (!resizeObserver) window.removeEventListener("resize", resize);
      intersectionObserver?.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      renderer.domElement.removeEventListener("webglcontextlost", handleContextLost, false);
      disposeScene();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  useEffect(() => { drawRef.current?.(); }, [state, reducedMotion]);

  if (webglFailed) return fallback || null;
  return <div ref={hostRef} className={styles.threeArtwork} role="img" aria-label="Bii, Aahana's three-dimensional bee companion" />;
}
