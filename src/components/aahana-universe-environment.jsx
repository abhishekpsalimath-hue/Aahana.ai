"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

function makeArchGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-2.7, -3.6);
  shape.lineTo(-2.7, 1.05);
  shape.quadraticCurveTo(-2.7, 3.35, 0, 3.35);
  shape.quadraticCurveTo(2.7, 3.35, 2.7, 1.05);
  shape.lineTo(2.7, -3.6);
  shape.lineTo(1.95, -3.6);
  shape.lineTo(1.95, 1.0);
  shape.quadraticCurveTo(1.95, 2.58, 0, 2.58);
  shape.quadraticCurveTo(-1.95, 2.58, -1.95, 1.0);
  shape.lineTo(-1.95, -3.6);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.42, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: 0.09, bevelThickness: 0.08, curveSegments: 18 });
  geometry.center();
  return geometry;
}

export default function AahanaUniverseEnvironment() {
  const hostRef = useRef(null);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    const compact = window.matchMedia?.("(max-width: 760px)").matches === true;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !compact, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1 : 1.35));
    renderer.setClearColor(0x07050d, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.className = "aahana-universe-canvas";
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const universeFlow = new THREE.Group();
    scene.add(universeFlow);
    scene.fog = new THREE.FogExp2(0x090713, 0.022);
    const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 100);
    camera.position.set(0, 2.3, 14.5);
    camera.lookAt(0, 1.3, -5.5);

    scene.add(new THREE.HemisphereLight(0xc9b4ff, 0x080710, 1.25));
    const key = new THREE.PointLight(0xb78aff, 85, 34, 1.8);
    key.position.set(0, 5, -5);
    scene.add(key);
    const cool = new THREE.PointLight(0x62c9d2, 46, 30, 1.9);
    cool.position.set(-8, 1, -5);
    scene.add(cool);
    const warm = new THREE.PointLight(0x9274ff, 34, 28, 1.9);
    warm.position.set(8, 1, -8);
    scene.add(warm);

    // A monumental dimensional gateway: an architectural threshold, not a planet.
    const gateway = new THREE.Group();
    gateway.position.set(0, 2.55, -13);
    gateway.scale.setScalar(compact ? 0.82 : 1);
    const arch = new THREE.Mesh(
      makeArchGeometry(),
      new THREE.MeshStandardMaterial({ color: 0x9f78e9, metalness: 0.72, roughness: 0.24, emissive: 0x542a92, emissiveIntensity: 0.72 })
    );
    gateway.add(arch);
    const inner = new THREE.Mesh(
      new THREE.PlaneGeometry(3.65, 5.25),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 } },
        vertexShader: "varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
        fragmentShader: "varying vec2 vUv;uniform float uTime;void main(){vec2 p=vUv-0.5;float bands=0.5+0.5*sin(p.y*9.0+sin(p.x*7.0+uTime*0.18)*1.5);float glow=exp(-abs(p.x)*4.0)*0.22+bands*0.08;vec3 a=vec3(0.12,0.07,0.25);vec3 b=vec3(0.38,0.22,0.68);vec3 c=vec3(0.08,0.42,0.48);vec3 col=mix(a,b,smoothstep(0.0,0.8,vUv.y));col=mix(col,c,smoothstep(0.45,1.0,vUv.x)*0.32);gl_FragColor=vec4(col,0.32+glow);}"
      })
    );
    inner.position.set(0, 0.08, -0.12);
    gateway.add(inner);
    const threshold = new THREE.Mesh(
      new THREE.BoxGeometry(4.9, 0.1, 0.9),
      new THREE.MeshStandardMaterial({ color: 0xc7a9ff, emissive: 0x7e4bc5, emissiveIntensity: 1.5, metalness: 0.5, roughness: 0.3 })
    );
    threshold.position.set(0, -3.25, 0.18);
    gateway.add(threshold);
    universeFlow.add(gateway);

    // Tall dimensional pylons establish scale and depth around the gateway.
    const pylons = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const depth = -4 - Math.floor(i / 2) * 3.1;
      const height = 2.8 + (i % 3) * 1.25;
      const width = 0.32 + (i % 2) * 0.16;
      const pylon = new THREE.Mesh(
        new THREE.BoxGeometry(width, height, 0.5),
        new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? 0x5d4b7e : 0x282039, metalness: 0.76, roughness: 0.32, emissive: 0x26143d, emissiveIntensity: 0.55 })
      );
      pylon.position.set(side * (4.0 + Math.floor(i / 2) * 0.9), height / 2 - 0.2, depth);
      pylons.add(pylon);
      const seam = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, height * 0.72, 0.53),
        new THREE.MeshBasicMaterial({ color: i % 2 ? 0x8fe2dc : 0xb998ff, transparent: true, opacity: 0.72 })
      );
      seam.position.set(pylon.position.x - side * width * 0.22, pylon.position.y, depth + 0.27);
      pylons.add(seam);
    }
    universeFlow.add(pylons);

    // A perspective floor grid and floating terraces make the world navigable.
    const floor = new THREE.Group();
    const floorMat = new THREE.LineBasicMaterial({ color: 0x9275c8, transparent: true, opacity: 0.22 });
    for (let i = -12; i <= 12; i++) {
      const x = i * 0.8;
      const points = [new THREE.Vector3(x, -1.25, 5), new THREE.Vector3(x * 0.22, -1.25, -25)];
      floor.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), floorMat));
    }
    for (let j = 0; j < 13; j++) {
      const z = 4 - j * 2.2;
      const width = 12 - j * 0.68;
      floor.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-width, -1.25, z), new THREE.Vector3(width, -1.25, z)]), floorMat));
    }
    universeFlow.add(floor);

    const terraces = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1;
      const platform = new THREE.Mesh(
        new THREE.BoxGeometry(2.2 - i * 0.22, 0.16, 1.15),
        new THREE.MeshStandardMaterial({ color: 0x29213b, metalness: 0.68, roughness: 0.36, emissive: 0x2e1c48, emissiveIntensity: 0.5 })
      );
      platform.position.set(side * (4.2 + i * 0.55), -0.45 + i * 0.34, -3 - i * 3.2);
      terraces.add(platform);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(1.8 - i * 0.18, 0.035, 0.035), new THREE.MeshBasicMaterial({ color: 0xa98aff }));
      edge.position.set(platform.position.x, platform.position.y + 0.1, platform.position.z + 0.58);
      terraces.add(edge);
    }
    universeFlow.add(terraces);

    // Sparse distant stars provide scale without wallpaper-like particle noise.
    const count = compact ? 260 : 520;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 46;
      positions[i * 3 + 1] = Math.random() * 19 - 1;
      positions[i * 3 + 2] = -8 - Math.random() * 38;
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xc9b8ed, size: compact ? 0.025 : 0.032, transparent: true, opacity: 0.42, depthWrite: false }));
    universeFlow.add(stars);

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointerMove = (event) => {
      const rect = host.getBoundingClientRect();
      pointer.tx = ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 0.42;
      pointer.ty = ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 0.16;
    };
    host.addEventListener("pointermove", onPointerMove, { passive: true });
    let frame = 0;
    let last = 0;
    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.fov = compact ? 48 : 43;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    const clock = new THREE.Clock();
    const draw = (time) => {
      frame = requestAnimationFrame(draw);
      if (time - last < (compact ? 34 : 24)) return;
      last = time;
      const elapsed = clock.getElapsedTime();
      pointer.x += (pointer.tx - pointer.x) * 0.035;
      pointer.y += (pointer.ty - pointer.y) * 0.035;
      camera.position.x = pointer.x * 1.8;
      camera.position.y = 2.3 - pointer.y * 1.2;
      camera.lookAt(pointer.x * 0.5, 1.3 - pointer.y * 0.25, -5.5);
      if (!reducedMotion) {
        // The universe approaches the person in the Assistant workspace.
        // The camera stays observer-centred; the environment itself advances.
        const approach = 0.5 - 0.5 * Math.cos(elapsed * 0.115);
        universeFlow.position.z = approach * 3.8;
        universeFlow.scale.setScalar(1 + approach * 0.075);
        gateway.rotation.y = Math.sin(elapsed * 0.12) * 0.035 + approach * 0.018;
        inner.material.uniforms.uTime.value = elapsed;
        pylons.children.forEach((item, index) => {
          if (index % 2 === 1) item.material.opacity = 0.52 + Math.sin(elapsed * 0.7 + index) * 0.12;
        });
        floor.position.z = (elapsed * 0.16) % 2.2;
      }
      renderer.render(scene, camera);
    };
    draw(0);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      host.removeEventListener("pointermove", onPointerMove);
      scene.traverse((object) => {
        object.geometry?.dispose?.();
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
        else object.material?.dispose?.();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={hostRef} className="aahana-universe-environment" aria-hidden="true" />;
}
