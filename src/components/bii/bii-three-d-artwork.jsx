"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import styles from "./bii-companion.module.css";
import { canAnimateBiiRenderer } from "./bii-renderer-lifecycle.mjs";
import { getBiiMotionFrame } from "./bii-motion.mjs";

/**
 * Bii's premium intelligence form: a luminous, pearl-like core held within
 * finely machined orbital rings. State motion is driven by the existing
 * operation lifecycle; no decorative animation claims task completion.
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
    camera.position.set(0, 0, 7.8);
    const stage = new THREE.Group();
    scene.add(stage);

    scene.add(new THREE.HemisphereLight(0xfff8ff, 0x4b315e, 1.75));
    const key = new THREE.DirectionalLight(0xfff0dc, 3.2);
    key.position.set(-3.5, 4.5, 5);
    scene.add(key);
    const fill = new THREE.PointLight(0xc4a0ff, 22, 15);
    fill.position.set(3.2, 0.7, -2.2);
    scene.add(fill);
    const edge = new THREE.PointLight(0xffdfb2, 9, 12);
    edge.position.set(-2.5, -2, 2.5);
    scene.add(edge);

    const pearl = new THREE.MeshPhysicalMaterial({
      color: 0xf4eaff, roughness: 0.19, metalness: 0.12,
      clearcoat: 1, clearcoatRoughness: 0.12, iridescence: 0.7,
      iridescenceIOR: 1.32, iridescenceThicknessRange: [180, 420],
    });
    const amethyst = new THREE.MeshPhysicalMaterial({
      color: 0x9870c5, roughness: 0.22, metalness: 0.32,
      clearcoat: 1, clearcoatRoughness: 0.16,
    });
    const gold = new THREE.MeshStandardMaterial({
      color: 0xe8c99a, metalness: 0.78, roughness: 0.23,
    });
    const glow = new THREE.MeshBasicMaterial({ color: 0xd9bdff, transparent: true, opacity: 0.16 });

    const core = new THREE.Group();
    stage.add(core);
    const mantle = new THREE.Mesh(new THREE.IcosahedronGeometry(1.02, 5), pearl);
    mantle.scale.set(0.94, 1.04, 0.82);
    core.add(mantle);

    const inner = new THREE.Mesh(
      new THREE.SphereGeometry(0.58, 48, 40),
      new THREE.MeshPhysicalMaterial({
        color: 0xc7a5f5, emissive: 0x603a91, emissiveIntensity: 0.34,
        roughness: 0.2, metalness: 0.2, clearcoat: 1,
      })
    );
    inner.position.set(0, 0, 0.08);
    core.add(inner);

    const halo = new THREE.Mesh(new THREE.SphereGeometry(1.22, 40, 32), glow);
    halo.scale.set(0.96, 1.04, 0.8);
    core.add(halo);

    const orbitA = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.022, 10, 160), gold);
    orbitA.rotation.set(0.92, 0.18, -0.36);
    stage.add(orbitA);
    const orbitB = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.012, 8, 160), amethyst);
    orbitB.rotation.set(1.18, -0.62, 0.44);
    stage.add(orbitB);
    const orbitC = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.009, 8, 144), pearl);
    orbitC.rotation.set(0.28, 1.08, 0.86);
    stage.add(orbitC);

    const satelliteGeometry = new THREE.SphereGeometry(0.075, 20, 16);
    const satellites = [
      { angle: 0.55, radius: 1.48, y: 0.12, material: gold },
      { angle: 2.72, radius: 1.58, y: -0.08, material: pearl },
      { angle: 4.7, radius: 1.38, y: 0.16, material: amethyst },
    ].map((item) => {
      const mesh = new THREE.Mesh(satelliteGeometry, item.material);
      mesh.position.set(Math.cos(item.angle) * item.radius, Math.sin(item.angle) * item.radius * 0.56 + item.y, 0.18);
      stage.add(mesh);
      return mesh;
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
    const draw = (advance = false) => {
      if (disposed || contextLost) return;
      const currentState = stateRef.current;
      if (advance && !reducedMotionRef.current) frame += 0.016;
      const pose = getBiiMotionFrame(currentState, frame, { reducedMotion: reducedMotionRef.current });
      stage.position.set(pose.x, pose.y, pose.z);
      stage.rotation.set(pose.rotationX, pose.rotationY, pose.rotationZ);
      core.rotation.set(frame * 0.035, frame * 0.11, frame * 0.025);
      orbitA.rotation.y = 0.18 + frame * (currentState === "thinking" || currentState === "researching" ? 0.2 : 0.075);
      orbitB.rotation.z = 0.44 - frame * (currentState === "creating" ? 0.18 : 0.055);
      orbitC.rotation.x = 0.28 + frame * 0.035;
      satellites.forEach((satellite, index) => {
        const baseY = [0.12, -0.08, 0.16][index];
        satellite.position.y = baseY + Math.sin(frame * 0.65 + index * 2.1) * 0.035;
      });
      const pulse = currentState === "listening" ? 1.035 : currentState === "success" ? 1.055 : 1;
      core.scale.setScalar(pulse);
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
  return <div ref={hostRef} className={styles.threeArtwork} role="img" aria-label="Bii, Aahana's premium three-dimensional intelligence companion" />;
}
