"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import styles from "./bii-companion.module.css";
import { canAnimateBiiRenderer } from "./bii-renderer-lifecycle.mjs";

const ACTIVE_STATES = new Set(["wake", "listening", "thinking", "researching", "creating", "executing", "success"]);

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
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
    camera.position.set(0, 0.2, 7.6);
    const root = new THREE.Group();
    scene.add(root);

    scene.add(new THREE.HemisphereLight(0xfff5ff, 0x39244e, 2.0));
    const key = new THREE.DirectionalLight(0xffe5c4, 3.1);
    key.position.set(-3, 4, 5);
    scene.add(key);
    const rim = new THREE.PointLight(0xb68cff, 18, 14);
    rim.position.set(3, 1, -2);
    scene.add(rim);

    const plum = new THREE.MeshPhysicalMaterial({ color: 0x704b91, roughness: 0.3, metalness: 0.08, clearcoat: 0.8, clearcoatRoughness: 0.22 });
    const pearl = new THREE.MeshPhysicalMaterial({ color: 0xfff0df, roughness: 0.26, metalness: 0.02, clearcoat: 0.7 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xe6bf83, metalness: 0.48, roughness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x392b43, roughness: 0.32 });
    const wingMat = new THREE.MeshPhysicalMaterial({ color: 0xdcc8f3, roughness: 0.18, metalness: 0.05, transmission: 0.28, thickness: 0.3, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });

    const sphere = (parent, scale, material, position) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 32), material);
      mesh.scale.set(...scale);
      mesh.position.set(...position);
      parent.add(mesh);
      return mesh;
    };

    // Rounded hood, inset pearl face, and compact bee-like body.
    sphere(root, [1.02, 1.08, 0.78], plum, [0, 0.28, 0]);
    sphere(root, [0.82, 0.87, 0.72], pearl, [0, 0.22, 0.29]);
    sphere(root, [0.66, 0.55, 0.58], plum, [0, -0.94, -0.02]);
    sphere(root, [0.68, 0.12, 0.59], gold, [0, -0.86, 0.02]);
    sphere(root, [0.35, 0.27, 0.31], plum, [0, -0.72, 0.42]);

    // Expressive eyes and a soft curved smile.
    const leftEye = sphere(root, [0.055, 0.09, 0.045], dark, [-0.29, 0.28, 1.045]);
    const rightEye = sphere(root, [0.055, 0.09, 0.045], dark, [0.29, 0.28, 1.045]);
    const smileCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.16, -0.04, 1.055),
      new THREE.Vector3(0, -0.22, 1.075),
      new THREE.Vector3(0.16, -0.04, 1.055)
    );
    const smile = new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 20, 0.018, 8, false), new THREE.MeshStandardMaterial({ color: 0x9d6d7c, roughness: 0.5 }));
    root.add(smile);

    // Antennae and pearl tips.
    [-1, 1].forEach((side) => {
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.48, 12), plum);
      antenna.position.set(side * 0.42, 1.34, 0);
      antenna.rotation.z = side * -0.42;
      root.add(antenna);
      sphere(root, [0.09, 0.09, 0.09], gold, [side * 0.53, 1.57, 0]);
    });

    // Four translucent wings flap from shoulder pivots.
    const wings = [];
    [-1, 1].forEach((side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.78, -0.02, -0.05);
      root.add(pivot);
      const wing = sphere(pivot, [0.57, 0.27, 0.045], wingMat, [side * 0.42, 0.12, -0.02]);
      wing.rotation.z = side * -0.22;
      const lower = sphere(pivot, [0.42, 0.19, 0.035], wingMat, [side * 0.35, -0.25, -0.02]);
      lower.rotation.z = side * 0.18;
      wings.push({ pivot, side });
    });

    // Small gold A medallion on the hood.
    const badge = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 10, 36), gold);
    badge.position.set(0.78, 0.46, 0.58);
    root.add(badge);
    sphere(root, [0.055, 0.055, 0.025], pearl, [0.78, 0.46, 0.62]);

    // Arms and feet keep the silhouette warm and organic.
    [-1, 1].forEach((side) => {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.28, 4, 10), plum);
      arm.position.set(side * 0.76, -0.82, 0.05);
      arm.rotation.z = side * -0.72;
      root.add(arm);
      const foot = sphere(root, [0.16, 0.07, 0.12], gold, [side * 0.27, -1.55, 0.12]);
      foot.rotation.z = side * 0.12;
    });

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
    const draw = (animateMotion = false) => {
      if (disposed || contextLost) return;
      const currentState = stateRef.current;
      const active = ACTIVE_STATES.has(currentState);
      if (animateMotion && !reducedMotionRef.current) {
        frame += 0.016;
        root.position.y = Math.sin(frame * (active ? 2.5 : 1.35)) * (active ? 0.075 : 0.035);
        root.rotation.y = Math.sin(frame * 0.55) * 0.12;
        root.rotation.z = Math.sin(frame * 0.8) * 0.025;
        wings.forEach(({ pivot, side }) => {
          pivot.rotation.y = side * (0.18 + Math.sin(frame * (active ? 13 : 7)) * (active ? 0.46 : 0.22));
          pivot.rotation.z = side * (0.12 + Math.sin(frame * (active ? 13 : 7)) * 0.08);
        });
      }
      if (currentState === "rest") {
        leftEye.scale.y = rightEye.scale.y = 0.025;
      } else {
        leftEye.scale.y = rightEye.scale.y = 0.09;
      }
      if (currentState === "thinking" || currentState === "researching" || currentState === "executing") {
        leftEye.position.y = rightEye.position.y = 0.31;
      } else {
        leftEye.position.y = rightEye.position.y = 0.28;
      }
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
      if (visible) {
        draw(false);
        startLoop();
      } else {
        stopLoop();
      }
    });
    intersectionObserver?.observe(host);
    const handleVisibilityChange = () => {
      if (document.hidden) stopLoop();
      else {
        draw(false);
        startLoop();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    const drawRefCurrent = () => {
      draw(false);
      if (reducedMotionRef.current) stopLoop();
      else startLoop();
    };
    drawRef.current = drawRefCurrent;
    drawRefCurrent();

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

  useEffect(() => {
    drawRef.current?.();
  }, [state, reducedMotion]);

  if (webglFailed) return fallback || null;
  return <div ref={hostRef} className={styles.threeArtwork} role="img" aria-label="Bii, Aahana's three-dimensional bee-inspired companion" />;
}
