"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { getUniverseRenderProfile } from "@/lib/universe/render-quality.mjs";
import { createCosmicDustField } from "@/lib/universe/cosmic-dust-field.mjs";
import { getKeplerianMeanMotion, getKeplerianOrbitPath, getKeplerianPosition } from "@/lib/universe/orbital-mechanics.mjs";
import { UNIVERSE_CELESTIAL_LAYOUT, UNIVERSE_PLANET_SURFACE_STYLES, getUniverseCelestialPosition } from "@/lib/universe/celestial-layout.mjs";

export default function AahanaUniverseEnvironment() {
  const hostRef = useRef(null);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    let compact = window.matchMedia?.("(max-width: 760px)").matches === true;
    const readRenderProfile = () => getUniverseRenderProfile({ compact, devicePixelRatio: window.devicePixelRatio || 1, deviceMemory: navigator.deviceMemory, hardwareConcurrency: navigator.hardwareConcurrency });
    // Hardware capability hints are stable during a session. Recompute only when
    // the viewport changes instead of querying them on every animation frame.
    let activeRenderProfile = readRenderProfile();
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !compact, powerPreference: "high-performance" });
    } catch (error) {
      console.error("Aahana Universe WebGL initialization failed", error);
      host.dataset.universeFallback = "true";
      return undefined;
    }
    renderer.setPixelRatio(activeRenderProfile.pixelRatio);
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
    scene.fog = new THREE.FogExp2(0x090713, 0.012);
    const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 100);
    let cameraYaw = 0;
    let cameraPitch = 0;
    let cameraDistance = 20;
    let cameraDistanceGoal = 20;
    const cameraTarget = new THREE.Vector3(0, 1.3, -5.5);
    const cameraTargetGoal = cameraTarget.clone();
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    camera.position.set(0, 2.3, 14.5);
    camera.lookAt(cameraTarget);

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


    // A vast layered cosmos surrounds the observer; architecture is no longer the focal point.
    const universe = new THREE.Group();
    universeFlow.add(universe);

    const nebulaVertex = "varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}";
    const nebulaFragment = "varying vec2 vUv; uniform float uTime; uniform vec3 uTint; uniform float uSeed; float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);} float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);} float fbm(vec2 p){float v=0.,a=.52;for(int i=0;i<5;i++){v+=a*noise(p);p*=2.03;a*=.5;}return v;} void main(){vec2 p=(vUv-.5)*vec2(2.0,1.2);float n=fbm(p*3.2+vec2(uTime*.008,-uTime*.004));float cloud=smoothstep(.43,.82,n)*(1.0-smoothstep(.12,.82,length(p)));float wisps=pow(max(0.,fbm(p*6.0+4.0)-.48),2.0);float alpha=cloud*.42+wisps*.16;vec3 col=uTint*(.55+n*.9);gl_FragColor=vec4(col,alpha);}";
    const nebulaMaterials = [];
    [
      [-5.8,2.1,-16,19,11,0x6032a0,2.1],
      [5.4,1.2,-22,21,12,0x245c83,8.4],
      [-1.0,-2.8,-28,24,13,0x48265f,14.2],
      [8.0,5.2,-34,19,10,0x75406d,21.7],
      [-9.0,4.5,-40,22,12,0x304c87,28.1],
    ].forEach(([x,y,z,w,h,tint,seed]) => {
      const material = new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{uTime:{value:0},uTint:{value:new THREE.Color(tint)},uSeed:{value:seed}},vertexShader:nebulaVertex,fragmentShader:nebulaFragment});
      const cloud = new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);
      cloud.position.set(x,y,z); cloud.rotation.z=seed*.13; universe.add(cloud); nebulaMaterials.push(material);
    });

    // Layered aurora curtains add a second kind of atmospheric VFX: tall,
    // translucent magnetic ribbons rather than more opaque nebula blobs.
    // Three shallow depth planes create parallax while keeping draw calls low.
    const auroraMaterials = [];
    const auroraFragment = `varying vec2 vUv;
      uniform float uTime;
      uniform float uSeed;
      float aHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
      float aNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(aHash(i), aHash(i + vec2(1.0, 0.0)), f.x),
          mix(aHash(i + vec2(0.0, 1.0)), aHash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 p = (vUv - 0.5) * vec2(2.0, 1.0);
        float drift = uTime * 0.012;
        float broad = aNoise(vec2(p.x * 2.4 + uSeed, p.y * 1.8 - drift));
        float fine = aNoise(vec2(p.x * 7.0 - drift * 1.7, p.y * 3.2 + uSeed * 2.0));
        float folds = sin((p.x * 8.0 + broad * 4.2 + fine * 1.6) + drift * 2.0);
        float curtains = pow(max(0.0, folds * 0.5 + 0.5), 5.5);
        float vertical = smoothstep(-0.58, -0.12, p.y) * (1.0 - smoothstep(0.22, 0.72, p.y));
        float edge = 1.0 - smoothstep(0.24, 1.08, abs(p.x));
        float turbulence = smoothstep(0.18, 0.88, broad * 0.7 + fine * 0.3);
        float veil = vertical * edge * (0.16 + curtains * 0.62) * (0.42 + turbulence * 0.58);
        float shimmer = pow(max(0.0, sin(p.x * 19.0 + broad * 8.0 - drift * 5.0)), 14.0);
        vec3 teal = vec3(0.10, 0.78, 0.72);
        vec3 cyan = vec3(0.30, 0.72, 1.0);
        vec3 lilac = vec3(0.58, 0.34, 0.94);
        vec3 color = mix(teal, cyan, smoothstep(-0.45, 0.35, p.x + broad * 0.3));
        color = mix(color, lilac, smoothstep(0.15, 0.82, fine + p.x * 0.12) * 0.68);
        color += vec3(0.35, 0.7, 1.0) * shimmer * 0.18;
        float alpha = clamp(veil * 0.24 + shimmer * vertical * edge * 0.035, 0.0, 0.19);
        gl_FragColor = vec4(color, alpha);
      }`;
    const auroraLayers = compact
      ? [[-5.5, 2.8, -48, 24, 9, 3.7], [7.0, 0.6, -59, 22, 8, 8.9]]
      : [[-5.5, 2.8, -48, 24, 9, 3.7], [7.0, 0.6, -55, 26, 10, 8.9], [-11.0, -2.0, -64, 23, 8, 14.2]];
    auroraLayers.forEach(([x, y, z, width, height, seed], index) => {
      const material = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uSeed: { value: seed } },
        vertexShader: nebulaVertex,
        fragmentShader: auroraFragment,
      });
      const curtain = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
      curtain.position.set(x, y, z);
      curtain.rotation.z = (index - 1) * 0.11;
      universe.add(curtain);
      auroraMaterials.push(material);
    });

    // A distant spiral galaxy: four logarithmic arms, a bright stellar bulge,
    // turbulent star-forming knots and dark dust lanes give it a layered silhouette.
    const galaxyMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: nebulaVertex,
      fragmentShader: `varying vec2 vUv;
        uniform float uTime;
        float galaxyHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float galaxyNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(galaxyHash(i), galaxyHash(i + vec2(1.0, 0.0)), f.x),
            mix(galaxyHash(i + vec2(0.0, 1.0)), galaxyHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float galaxyFbm(vec2 p) {
          float value = 0.0;
          float amplitude = 0.52;
          for (int i = 0; i < 4; i++) {
            value += galaxyNoise(p) * amplitude;
            p *= 2.03;
            amplitude *= 0.5;
          }
          return value;
        }
        void main() {
          // Correct the plane's aspect ratio so the disk reads as a tilted galaxy,
          // not a stretched circular gradient.
          vec2 p = (vUv - 0.5) * vec2(2.0, 2.55);
          float radius = length(p);
          float angle = atan(p.y, p.x);
          float safeRadius = max(radius, 0.035);
          float spiralPhase = angle * 4.0 - log(safeRadius) * 4.65 - uTime * 0.012;
          float armWave = cos(spiralPhase + sin(radius * 10.0) * 0.16);
          float armCore = pow(max(armWave, 0.0), 10.0);
          float armBody = smoothstep(-0.24, 0.82, armWave);
          float disk = exp(-radius * 2.15) * (1.0 - smoothstep(0.78, 1.18, radius));
          float bulge = exp(-radius * radius * 31.0);
          float halo = exp(-radius * 4.2) * (1.0 - smoothstep(0.68, 1.0, radius));
          float turbulence = galaxyFbm(p * vec2(13.0, 19.0) + vec2(uTime * 0.006, -uTime * 0.003));
          float clumps = smoothstep(0.48, 0.82, turbulence) * armBody * disk;
          float dustLane = smoothstep(0.58, 0.94, cos(spiralPhase - 0.42))
            * smoothstep(0.16, 0.34, radius)
            * (1.0 - smoothstep(0.68, 0.94, radius));
          float fineStars = smoothstep(0.78, 0.96, galaxyNoise(p * 92.0 + turbulence * 7.0))
            * disk * armBody;
          vec3 outerColor = mix(vec3(0.10, 0.22, 0.42), vec3(0.30, 0.47, 0.78), turbulence);
          vec3 armColor = mix(vec3(0.36, 0.31, 0.72), vec3(0.78, 0.58, 0.96), clamp(armCore + clumps, 0.0, 1.0));
          vec3 color = mix(outerColor, armColor, clamp(armBody * 0.82, 0.0, 1.0));
          color += vec3(0.20, 0.31, 0.48) * clumps;
          color *= 1.0 - dustLane * 0.48;
          color = mix(color, vec3(0.96, 0.78, 0.91), bulge * 0.92);
          color += vec3(0.34, 0.25, 0.54) * halo * 0.42;
          color += vec3(0.68, 0.78, 1.0) * fineStars * 0.38;
          float alpha = clamp(disk * (0.10 + armBody * 0.26 + armCore * 0.23 + clumps * 0.22 + fineStars * 0.18)
            + bulge * 0.64 + halo * 0.08, 0.0, 0.76);
          alpha *= 1.0 - smoothstep(0.88, 1.12, radius);
          gl_FragColor = vec4(color, alpha);
        }`
    });
    const galaxy = new THREE.Mesh(new THREE.PlaneGeometry(19, 12), galaxyMaterial);
    galaxy.position.set(-5.2, 3.0, -38);
    galaxy.rotation.z = -0.32;
    universe.add(galaxy);

    // A second, visibly different elliptical galaxy adds a compact stellar core,
    // a soft elongated halo and granular globular-cluster structure.
    const ellipticalGalaxyMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: nebulaVertex,
      fragmentShader: `varying vec2 vUv;
        uniform float uTime;
        float eHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float eNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(eHash(i),eHash(i+vec2(1.,0.)),f.x),mix(eHash(i+vec2(0.,1.)),eHash(i+vec2(1.,1.)),f.x),f.y);}
        void main(){
          vec2 p=(vUv-.5)*vec2(2.0,2.8);
          float r=length(p);
          float halo=exp(-r*2.25)*(1.0-smoothstep(.72,1.12,r));
          float core=exp(-r*r*24.0);
          float grain=eNoise(p*vec2(48.0,72.0)+uTime*.001);
          float clusters=smoothstep(.68,.94,grain)*halo;
          float lanes=smoothstep(.76,.96,eNoise(p*17.0+2.4))*halo;
          vec3 color=mix(vec3(.24,.34,.58),vec3(.72,.57,.84),grain);
          color=mix(color,vec3(.96,.82,.67),core*.9);
          color+=vec3(.62,.78,1.0)*clusters*.52;
          color*=1.0-lanes*.16;
          float alpha=clamp(halo*(.15+grain*.12)+core*.62+clusters*.14,0.0,.72);
          gl_FragColor=vec4(color,alpha);
        }`
    });
    const ellipticalGalaxy = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), ellipticalGalaxyMaterial);
    ellipticalGalaxy.position.set(13.5, 2.7, -61);
    ellipticalGalaxy.rotation.z = .48;
    universe.add(ellipticalGalaxy);

    // Barred spiral and irregular galaxies use distinct procedural structures.
    const makeDistantGalaxy = (kind, position, size, seed) => {
      const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uSeed: { value: seed } },
        vertexShader: nebulaVertex,
        fragmentShader: `varying vec2 vUv; uniform float uTime; uniform float uSeed;
          float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
          float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
          void main(){
            vec2 p=(vUv-.5)*vec2(2.0,2.45); float r=length(p); float a=atan(p.y,p.x);
            float noise=n(p*31.0+uSeed+uTime*.002);
            float core=exp(-r*r*26.0);
            float disk=exp(-r*2.1)*(1.0-smoothstep(.72,1.12,r));
            float structure=0.0; float dust=0.0; vec3 color;
            if(${kind.toFixed(1)}<.5){
              float bar=exp(-abs(p.y)*17.0)*exp(-abs(p.x)*1.9);
              float arm=cos(a*2.0-log(max(r,.035))*3.9-uTime*.01);
              structure=smoothstep(.12,.92,arm)*disk;
              dust=smoothstep(.52,.88,cos(a*2.0-log(max(r,.035))*3.9+.55))*smoothstep(.12,.32,r)*disk;
              color=mix(vec3(.16,.28,.54),vec3(.75,.62,.98),structure);
              color=mix(color,vec3(1.0,.78,.55),max(core,bar*.78));
              color*=1.0-dust*.5;
              structure=max(structure,bar*.9);
            }else{
              float clouds=n(p*vec2(8.0,13.0)+uSeed*2.0);
              float knots=smoothstep(.48,.78,clouds)*disk;
              float filaments=smoothstep(.68,.91,n(p*vec2(23.0,17.0)-uSeed))*disk;
              structure=knots*.8+filaments*.45;
              color=mix(vec3(.12,.24,.46),vec3(.64,.38,.82),clouds);
              color=mix(color,vec3(.98,.64,.48),knots*.72);
              color+=vec3(.36,.72,.94)*filaments*.4;
            }
            float alpha=clamp(disk*(.12+structure*.36)+core*.55,0.0,.78);
            alpha*=1.0-smoothstep(.9,1.18,r);
            gl_FragColor=vec4(color,alpha);
          }`
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size*.66), material);
      mesh.position.set(...position);
      mesh.rotation.z = seed*.13;
      mesh.userData.galaxyMaterial = material;
      universe.add(mesh);
      return mesh;
    };
    const barredGalaxy = makeDistantGalaxy(0, [-17.5, 7.4, -70], 12.5, 4.8);
    barredGalaxy.userData.universeName = "Barred spiral galaxy";
    const irregularGalaxy = makeDistantGalaxy(1, [17.5, -8.2, -69], 11.5, 9.3);
    irregularGalaxy.userData.universeName = "Irregular galaxy";

    // A compact galaxy group: several independently shaped members share a
    // common region, with varied scale, tilt and separation in 3D depth.
    const galaxyClusterGroup = new THREE.Group();
    galaxyClusterGroup.position.set(0, 0, -1);
    universe.add(galaxyClusterGroup);
    const clusterGalaxyA = makeDistantGalaxy(0, [-7.2, 1.8, -60], 4.8, 13.1);
    const clusterGalaxyB = makeDistantGalaxy(1, [-2.4, 3.8, -64], 3.8, 17.4);
    const clusterGalaxyC = makeDistantGalaxy(0, [2.3, .4, -61], 4.2, 21.8);
    const clusterGalaxyD = makeDistantGalaxy(1, [-.5, -3.0, -67], 3.2, 26.2);
    [clusterGalaxyA, clusterGalaxyB, clusterGalaxyC, clusterGalaxyD].forEach((member) => {
      galaxyClusterGroup.attach(member);
    });
    clusterGalaxyA.userData.universeName = "Galaxy cluster — spiral member";
    clusterGalaxyB.userData.universeName = "Galaxy cluster — irregular member";
    clusterGalaxyC.userData.universeName = "Galaxy cluster — barred member";
    clusterGalaxyD.userData.universeName = "Galaxy cluster — dwarf member";

    // Procedural planetary materials add moving surface structure without external textures.
    // The shader extends MeshStandardMaterial so Three.js keeps its normal lighting pipeline.
    const makePlanet=(radius,color,style=0,seed=1)=> {
      const material=new THREE.MeshStandardMaterial({
        color, roughness:style===1?.72:style===2?.96:style===3?.68:.88, metalness:style===3?.16:.04,
        emissive:color, emissiveIntensity:.075,
      });
      material.onBeforeCompile=(shader)=>{
        shader.uniforms.uSurfaceTime={value:0};
        shader.uniforms.uSurfaceSeed={value:seed};
        shader.uniforms.uSurfaceStyle={value:style};
        shader.vertexShader=shader.vertexShader
          .replace("#include <common>","#include <common>\nvarying vec3 vPlanetPosition;")
          .replace("#include <begin_vertex>","#include <begin_vertex>\nvPlanetPosition=position;");
        shader.fragmentShader=shader.fragmentShader
          .replace("#include <common>",`#include <common>
varying vec3 vPlanetPosition;
uniform float uSurfaceTime;
uniform float uSurfaceSeed;
uniform float uSurfaceStyle;
float planetHash(vec3 p){p=fract(p*.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float planetNoise(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(mix(planetHash(i),planetHash(i+vec3(1,0,0)),f.x),mix(planetHash(i+vec3(0,1,0)),planetHash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(planetHash(i+vec3(0,0,1)),planetHash(i+vec3(1,0,1)),f.x),mix(planetHash(i+vec3(0,1,1)),planetHash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float planetFbm(vec3 p){float v=0.0,a=.5;for(int i=0;i<4;i++){v+=planetNoise(p)*a;p*=2.03;a*=.5;}return v;}`)
          .replace("#include <color_fragment>",`#include <color_fragment>
vec3 sphereDir=normalize(vPlanetPosition);
float surfaceNoise=planetFbm(sphereDir*8.0+vec3(uSurfaceSeed+uSurfaceTime*.018));
float fineNoise=planetFbm(sphereDir*27.0+uSurfaceSeed*2.7);
float latitude=abs(sphereDir.y);
if(uSurfaceStyle<.5){
  float continents=smoothstep(.43,.61,surfaceNoise+fineNoise*.18);
  float ridges=smoothstep(.48,.76,planetFbm(sphereDir*19.0+uSurfaceSeed*4.0));
  vec3 lowland=mix(vec3(.12,.075,.22),vec3(.27,.16,.39),surfaceNoise);
  vec3 highland=mix(vec3(.48,.35,.62),vec3(.78,.61,.82),ridges);
  diffuseColor.rgb=mix(lowland,highland,continents);
  diffuseColor.rgb*=.82+fineNoise*.32;
 }else if(uSurfaceStyle<1.5){
  float bands=sin((sphereDir.y*17.0+surfaceNoise*2.7+uSurfaceTime*.012)*3.14159);
  float storm=planetFbm(sphereDir*vec3(12.0,5.0,12.0)+uSurfaceSeed);
  vec3 bandA=vec3(.035,.19,.23);
  vec3 bandB=vec3(.11,.39,.43);
  vec3 bandC=vec3(.43,.69,.68);
  vec3 gas=mix(bandA,bandB,smoothstep(-.25,.55,bands));
  gas=mix(gas,bandC,smoothstep(.72,.9,storm)*.55);
  diffuseColor.rgb=gas*(.88+fineNoise*.2);
}else if(uSurfaceStyle<2.5){
  float iceNoise=planetFbm(sphereDir*vec3(18.0,24.0,18.0)+uSurfaceSeed*3.0);
  float fracture=pow(1.0-abs(planetNoise(sphereDir*42.0+uSurfaceSeed*5.0)-.5)*2.0,8.0);
  float polar= smoothstep(.35,.92,latitude);
  vec3 deepIce=vec3(.10,.31,.42);
  vec3 brightIce=vec3(.66,.88,.96);
  vec3 frost=vec3(.84,.93,.98);
  vec3 ice=mix(deepIce,brightIce,smoothstep(.28,.72,iceNoise));
  ice=mix(ice,frost,polar*.62);
  diffuseColor.rgb=mix(ice,vec3(.025,.11,.19),fracture*.48);
  diffuseColor.rgb*=.9+fineNoise*.18;
}else if(uSurfaceStyle<3.5){
  float lavaNoise=planetFbm(sphereDir*vec3(13.0,19.0,13.0)+uSurfaceSeed*2.0);
  float crackNoise=planetNoise(sphereDir*vec3(34.0,22.0,34.0)+uSurfaceSeed*7.0);
  float fissures=pow(1.0-abs(crackNoise-.5)*2.0,10.0);
  float glow=smoothstep(.72,.94,fissures+lavaNoise*.12);
  vec3 basalt=mix(vec3(.025,.018,.028),vec3(.16,.055,.045),lavaNoise);
  vec3 molten=mix(vec3(.95,.16,.025),vec3(1.0,.66,.12),lavaNoise);
  diffuseColor.rgb=mix(basalt,molten,glow*.92);
}else if(uSurfaceStyle<4.5){
  float dune=planetFbm(sphereDir*vec3(22.0,7.0,22.0)+uSurfaceSeed*3.0);
  float ridge=sin((sphereDir.y*24.0+dune*3.0)*3.14159);
  vec3 sand=mix(vec3(.28,.12,.045),vec3(.88,.53,.22),smoothstep(.28,.76,dune));
  vec3 brightDune=mix(vec3(.62,.31,.11),vec3(1.0,.77,.42),smoothstep(.1,.8,ridge));
  diffuseColor.rgb=mix(sand,brightDune,smoothstep(.35,.78,ridge)*.52);
  diffuseColor.rgb*=.9+fineNoise*.14;
}else if(uSurfaceStyle<5.5){
  float ocean=planetFbm(sphereDir*vec3(9.0,15.0,9.0)+uSurfaceSeed*4.0);
  float current=sin(sphereDir.y*31.0+uSurfaceTime*.04+ocean*5.0);
  float shallows=smoothstep(.48,.7,ocean+current*.035);
  vec3 abyss=mix(vec3(.008,.045,.13),vec3(.015,.19,.34),ocean);
  vec3 shallowsColor=mix(vec3(.02,.31,.42),vec3(.22,.68,.72),fineNoise);
  diffuseColor.rgb=mix(abyss,shallowsColor,shallows);
}else if(uSurfaceStyle<6.5){
  float crystal=planetFbm(sphereDir*vec3(18.0,29.0,18.0)+uSurfaceSeed*2.0);
  float facets=planetFbm(sphereDir*vec3(37.0,21.0,37.0)+uSurfaceSeed*5.0);
  float veins=pow(1.0-abs(planetNoise(sphereDir*vec3(52.0,34.0,52.0)+uSurfaceSeed*7.0)-.5)*2.0,9.0);
  float aurora=smoothstep(.56,.86,planetFbm(sphereDir*vec3(7.0,24.0,7.0)+uSurfaceSeed*3.0));
  vec3 obsidian=mix(vec3(.018,.045,.09),vec3(.035,.13,.2),crystal);
  vec3 sapphire=mix(vec3(.08,.34,.52),vec3(.34,.25,.68),facets);
  vec3 opal=mix(vec3(.48,.78,.82),vec3(.82,.91,.98),fineNoise);
  diffuseColor.rgb=mix(obsidian,sapphire,smoothstep(.28,.72,crystal));
  diffuseColor.rgb=mix(diffuseColor.rgb,opal,veins*.62+aurora*.22);
}else{
  float storm=planetFbm(sphereDir*vec3(8.0,19.0,8.0)+uSurfaceSeed*3.0);
  float bands=sin((sphereDir.y*22.0+storm*4.0+uSurfaceTime*.009)*3.14159);
  float cyclone=planetFbm(sphereDir*vec3(25.0,8.0,25.0)+uSurfaceSeed*6.0);
  float vortices=smoothstep(.66,.9,cyclone);
  vec3 deepIndigo=vec3(.075,.055,.18);
  vec3 roseCloud=vec3(.48,.18,.34);
  vec3 champagne=vec3(.86,.62,.42);
  vec3 cloudBands=mix(deepIndigo,roseCloud,smoothstep(-.35,.45,bands));
  cloudBands=mix(cloudBands,champagne,vortices*.68);
  diffuseColor.rgb=cloudBands*(.9+fineNoise*.18);
}
`);
        material.userData.surfaceShader=shader;
      };
      material.customProgramCacheKey=()=>`aahana-procedural-planet-${style}-v1`;
      return new THREE.Mesh(new THREE.SphereGeometry(radius,compact?32:64,compact?24:48),material);
    };
    const planetA=makePlanet(1.18,0x65518e,UNIVERSE_PLANET_SURFACE_STYLES.planetA,2.4); planetA.position.set(...getUniverseCelestialPosition("planetA", { compact })); universe.add(planetA);
    const planetRing=new THREE.Mesh(new THREE.RingGeometry(1.48,2.05,96),new THREE.MeshBasicMaterial({color:0xb69bdf,transparent:true,opacity:.36,side:THREE.DoubleSide,depthWrite:false}));
    planetRing.position.copy(planetA.position); planetRing.rotation.set(1.12,.18,-.32); universe.add(planetRing);
    const planetB=makePlanet(1.7,0x285d70,UNIVERSE_PLANET_SURFACE_STYLES.planetB,8.1); planetB.position.set(...getUniverseCelestialPosition("planetB", { compact })); universe.add(planetB);
    const moon=makePlanet(.34,0xc0a8d9,0,13.6); moon.position.set(...getUniverseCelestialPosition("moonB", { compact })); universe.add(moon);

    // Two monumental foreground worlds establish scale and make the scene read as a
    // navigable planetary system rather than a sparse star wallpaper.
    const planetC = makePlanet(2.15, 0x315b70, UNIVERSE_PLANET_SURFACE_STYLES.planetC, 21.4);
    planetC.position.set(...getUniverseCelestialPosition("planetC", { compact }));
    universe.add(planetC);
    const planetD = makePlanet(2.75, 0x74558e, UNIVERSE_PLANET_SURFACE_STYLES.planetD, 34.8);
    planetD.position.set(...getUniverseCelestialPosition("planetD", { compact }));
    universe.add(planetD);

    // Two distant worlds deliberately use different procedural surface families:
    // fractured blue ice and a dark volcanic crust cut by glowing magma fissures.
    const planetE = makePlanet(.96, 0x8bc7df, UNIVERSE_PLANET_SURFACE_STYLES.planetE, 63.2);
    planetE.position.set(...getUniverseCelestialPosition("planetE", { compact }));
    universe.add(planetE);
    const planetF = makePlanet(1.08, 0x8e3825, UNIVERSE_PLANET_SURFACE_STYLES.planetF, 74.9);
    planetF.position.set(...getUniverseCelestialPosition("planetF", { compact }));
    universe.add(planetF);
    const moonE = makePlanet(.24, 0xc5e6ef, 2, 81.3);
    moonE.position.set(planetE.position.x + 1.55, planetE.position.y + .28, planetE.position.z + .72);
    universe.add(moonE);

    // Multi-band ice-and-dust rings, tilted away from the viewer for visible depth.
    const makeRingSystem = (planet, inner, outer, tint, opacity, tilt) => {
      const group = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(inner, outer, compact ? 96 : 160, 4),
        new THREE.MeshStandardMaterial({
          color: tint, roughness: 1, metalness: .08, side: THREE.DoubleSide,
          transparent: true, opacity, depthWrite: false,
          emissive: tint, emissiveIntensity: .12,
        })
      );
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
      const fineBand = new THREE.Mesh(
        new THREE.RingGeometry(inner + (outer-inner)*.22, inner + (outer-inner)*.31, compact ? 96 : 160),
        new THREE.MeshBasicMaterial({ color: 0xe0d2f5, transparent: true, opacity: opacity*.48, side: THREE.DoubleSide, depthWrite: false })
      );
      fineBand.rotation.x = Math.PI / 2;
      group.add(fineBand);
      group.position.copy(planet.position);
      group.rotation.set(tilt, .18, -.28);
      universe.add(group);
      return group;
    };
    const ringsC = makeRingSystem(planetC, 2.55, 4.05, 0x9ab5c7, .27, 1.18);
    const ringsD = makeRingSystem(planetD, 3.15, 5.1, 0xb99bcb, .2, .94);
    const ringsE = makeRingSystem(planetE, 1.12, 1.68, 0x9fd9ec, .24, 1.32);

    // Small moons sit at distinct depths and follow quiet orbital paths.
    const moonC = makePlanet(.42, 0xc8c0d8, 0, 42.1);
    moonC.position.set(...getUniverseCelestialPosition("moonC", { compact }));
    universe.add(moonC);
    const moonD = makePlanet(.58, 0x6c8d9c, 1, 51.7);
    moonD.position.set(...getUniverseCelestialPosition("moonD", { compact }));
    universe.add(moonD);

    // Thin Fresnel-lit atmospheric rims give the worlds a planetary horizon,
    // rather than the flat, uniformly glowing appearance of coloured bubbles.
    const atmosphereVertex = "varying vec3 vNormal; varying vec3 vView; void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vNormal=normalize(normalMatrix*normal);vView=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}";
    const makeAtmosphere = (planet, tint, scale) => {
      const material = new THREE.ShaderMaterial({
        transparent:true, side:THREE.BackSide, blending:THREE.AdditiveBlending,
        depthWrite:false,
        uniforms:{uTint:{value:new THREE.Color(tint)},uTime:{value:0}},
        vertexShader:atmosphereVertex,
        fragmentShader:"varying vec3 vNormal; varying vec3 vView; uniform vec3 uTint; uniform float uTime; void main(){float facing=max(dot(normalize(vNormal),normalize(vView)),0.0);float rim=pow(1.0-facing,3.2);float glow=smoothstep(.12,.92,rim);float limb=pow(1.0-facing,1.35);float breathe=.94+.06*sin(uTime*.42);float shimmer=.97+.03*sin(uTime*1.7+rim*18.0);vec3 edgeTint=mix(uTint,vec3(.56,.88,1.0),smoothstep(.42,.9,limb)*.24);gl_FragColor=vec4(edgeTint,glow*.42*breathe*shimmer);}"
      });
      const shell = new THREE.Mesh(new THREE.SphereGeometry(planet.geometry.parameters.radius*scale,compact?24:40,compact?18:30),material);
      shell.position.copy(planet.position);
      universe.add(shell);
      return shell;
    };
    const atmosphereA=makeAtmosphere(planetA,0x9e83ff,1.085);
    const atmosphereB=makeAtmosphere(planetB,0x69c8df,1.075);
    const atmosphereC=makeAtmosphere(planetC,0x75c7e8,1.065);
    const atmosphereD=makeAtmosphere(planetD,0xc4a0ef,1.055);
    const atmosphereE=makeAtmosphere(planetE,0x9adff5,1.075);
    const atmosphereF=makeAtmosphere(planetF,0xff6b37,1.045);
    const atmosphereMaterials=[atmosphereA,atmosphereB,atmosphereC,atmosphereD,atmosphereE,atmosphereF].map((shell)=>shell.material);
    // High-altitude cloud decks add parallax and surface scale to the ocean
    // and storm worlds without turning their atmospheric rims into opaque halos.
    const planetaryCloudMaterials = [];
    const planetaryCloudVertex = "varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}";
    const planetaryCloudFragment = `varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uTint;
      uniform float uSeed;
      float cHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
      float cNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
        return mix(mix(cHash(i),cHash(i+vec2(1.0,0.0)),f.x),
          mix(cHash(i+vec2(0.0,1.0)),cHash(i+vec2(1.0,1.0)),f.x),f.y);
      }
      float cFbm(vec2 p){
        float value=0.0,amplitude=.55;
        for(int i=0;i<4;i++){value+=cNoise(p)*amplitude;p*=2.02;amplitude*=.5;}
        return value;
      }
      void main(){
        vec2 p=vec2(vUv.x*18.0+uTime*.0025+uSeed,vUv.y*7.0);
        float broad=cFbm(p);
        float detail=cFbm(p*2.7+vec2(-uTime*.004,uTime*.001));
        float stream=sin(vUv.y*46.0+broad*5.5+detail*2.0);
        float density=broad*.68+detail*.22+stream*.045;
        float cloud=smoothstep(.48,.69,density);
        float wisps=smoothstep(.64,.82,detail)*.22;
        float coverage=clamp(cloud*.78+wisps,0.0,.42);
        float limb=pow(max(0.0,1.0-abs(vUv.y-.5)*2.0),.35);
        gl_FragColor=vec4(uTint,coverage*limb*.42);
      }`;
    const makeCloudDeck = (planet, tint, seed) => {
      const material = new THREE.ShaderMaterial({
        transparent:true, depthWrite:false, side:THREE.FrontSide,
        uniforms:{uTime:{value:0},uTint:{value:new THREE.Color(tint)},uSeed:{value:seed}},
        vertexShader:planetaryCloudVertex, fragmentShader:planetaryCloudFragment,
      });
      const radius=planet.geometry.parameters.radius*1.012;
      const shell=new THREE.Mesh(new THREE.SphereGeometry(radius,compact?24:40,compact?18:30),material);
      shell.position.copy(planet.position);
      universe.add(shell);
      planetaryCloudMaterials.push(material);
      return shell;
    };
    const oceanCloudDeck=makeCloudDeck(planetB,0xc5e7ee,5.7);
    const stormCloudDeck=makeCloudDeck(planetD,0xe2d0ed,12.4);

    planetA.userData.universeName = "Violet planet";
    planetB.userData.universeName = "Ocean planet";
    moon.userData.universeName = "Moon";
    planetC.userData.universeName = "Prismatic crystal world";
    planetD.userData.universeName = "Storm giant";
    moonC.userData.universeName = "Outer moon";
    moonD.userData.universeName = "Ice moon";
    planetE.userData.universeName = "Glacial ring world";
    planetF.userData.universeName = "Volcanic lava world";
    moonE.userData.universeName = "Glacial moon";
    galaxy.userData.universeName = "Spiral galaxy";
    ellipticalGalaxy.userData.universeName = "Elliptical galaxy";
    // Foreground stellar systems use actual 3D emissive cores and layered coronas,
    // so important stars read differently from the distant point-star background.
    const makeStellarBody = (radius, coreColor, haloColor, position) => {
      const group = new THREE.Group();
      group.position.set(...position);
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(radius, compact ? 24 : 40, compact ? 18 : 32),
        new THREE.MeshBasicMaterial({ color: coreColor, toneMapped: false })
      );
      const corona = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 1.8, compact ? 20 : 32, compact ? 16 : 24),
        new THREE.MeshBasicMaterial({
          color: haloColor, transparent: true, opacity: .16,
          side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
          toneMapped: false,
        })
      );
      const innerGlow = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 1.22, compact ? 20 : 32, compact ? 16 : 24),
        new THREE.MeshBasicMaterial({
          color: haloColor, transparent: true, opacity: .24,
          side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
          toneMapped: false,
        })
      );
      group.add(core, corona, innerGlow);
      universe.add(group);
      return { group, core, corona, innerGlow };
    };
    const binarySystem = new THREE.Group();
    binarySystem.position.set(1.5, 7.2, -29);
    universe.add(binarySystem);
    const binaryStarA = makeStellarBody(.43, 0xffe5b5, 0xffb65c, [0, 0, 0]);
    const binaryStarB = makeStellarBody(.31, 0xb9e5ff, 0x63bfff, [0, 0, 0]);
    binarySystem.add(binaryStarA.group, binaryStarB.group);
    const blueGiant = makeStellarBody(.62, 0xb9dcff, 0x4d9dff, [-13.2, 5.4, -36]);
    const redGiant = makeStellarBody(.78, 0xffbd86, 0xff5b35, [14.4, -1.8, -40]);

    binaryStarA.core.userData.universeName = "Binary system — golden companion";
    binaryStarB.core.userData.universeName = "Binary system — blue companion";
    blueGiant.core.userData.universeName = "Blue giant star";
    redGiant.core.userData.universeName = "Red giant star";

    // A pulsar: compact neutron-star-inspired core with opposed rotating beams.
    const pulsar = new THREE.Group();
    pulsar.position.set(-17.2, -3.4, -62);
    universe.add(pulsar);
    const pulsarCore = new THREE.Mesh(new THREE.SphereGeometry(.34, compact ? 20 : 32, compact ? 16 : 24),
      new THREE.MeshBasicMaterial({ color: 0xc9f4ff, toneMapped: false }));
    pulsar.add(pulsarCore);
    const pulsarBeamMaterial = new THREE.MeshBasicMaterial({ color: 0x75dfff, transparent: true, opacity: .22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const pulsarBeamA = new THREE.Mesh(new THREE.ConeGeometry(.22, 7.5, compact ? 12 : 20, 1, true), pulsarBeamMaterial);
    const pulsarBeamB = pulsarBeamA.clone();
    pulsarBeamA.position.y = 3.9;
    pulsarBeamB.position.y = -3.9;
    pulsarBeamB.rotation.z = Math.PI;
    pulsar.add(pulsarBeamA, pulsarBeamB);
    pulsar.userData.universeName = "Pulsar";

    // Quasar nucleus and bipolar jets, rendered as a distant active galactic nucleus.
    const quasar = new THREE.Group();
    quasar.position.set(16.2, 8.2, -82);
    universe.add(quasar);
    const quasarCore = new THREE.Mesh(new THREE.SphereGeometry(.52, compact ? 20 : 32, compact ? 16 : 24),
      new THREE.MeshBasicMaterial({ color: 0xffe0b0, toneMapped: false }));
    const quasarDisk = new THREE.Mesh(new THREE.TorusGeometry(1.05, .18, 10, compact ? 64 : 100),
      new THREE.MeshBasicMaterial({ color: 0xffa45c, transparent: true, opacity: .62, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    quasarDisk.rotation.x = 1.15;
    const jetMaterial = new THREE.MeshBasicMaterial({ color: 0x8bc9ff, transparent: true, opacity: .2, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const quasarJetA = new THREE.Mesh(new THREE.ConeGeometry(.3, 9, 16, 1, true), jetMaterial);
    const quasarJetB = quasarJetA.clone();
    quasarJetA.position.y = 4.8;
    quasarJetB.position.y = -4.8;
    quasarJetB.rotation.z = Math.PI;
    quasar.add(quasarCore, quasarDisk, quasarJetA, quasarJetB);

    // Expanding supernova remnant: layered shell and shock-front ring.
    const supernova = new THREE.Group();
    supernova.position.set(-18.2, 9.5, -78);
    universe.add(supernova);
    const supernovaCore = new THREE.Mesh(new THREE.SphereGeometry(.26, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0xffe5bd, toneMapped: false }));
    const supernovaShellMaterial = new THREE.MeshBasicMaterial({ color: 0xff9867, transparent: true, opacity: .16, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false, wireframe: true });
    const supernovaShell = new THREE.Mesh(new THREE.SphereGeometry(1.7, compact ? 18 : 28, compact ? 14 : 20), supernovaShellMaterial);
    const supernovaShock = new THREE.Mesh(new THREE.TorusGeometry(1.65, .035, 6, compact ? 56 : 88),
      new THREE.MeshBasicMaterial({ color: 0xffc28c, transparent: true, opacity: .36, blending: THREE.AdditiveBlending, depthWrite: false }));
    supernovaShock.rotation.x = 1.05;
    supernova.add(supernovaCore, supernovaShell, supernovaShock);

    // Solar-flare arcs around the blue giant; these are visual coronal loops.
    const solarFlareLoops = [];
    [0, 1, 2].forEach((index) => {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(.92 + index * .16, .018 + index * .004, 5, compact ? 48 : 72, Math.PI * 1.38),
        new THREE.MeshBasicMaterial({ color: index === 1 ? 0xffd18b : 0x9bcfff, transparent: true, opacity: .38 - index * .06, blending: THREE.AdditiveBlending, depthWrite: false }));
      loop.rotation.set(.55 + index * .48, index * 1.1, index * .72);
      blueGiant.group.add(loop);
      solarFlareLoops.push(loop);
    });

    // A second compact solar system with two planets and a satellite.
    const remoteSystem = new THREE.Group();
    remoteSystem.position.set(...UNIVERSE_CELESTIAL_LAYOUT.remoteSystem);
    universe.add(remoteSystem);
    const remoteStar = makeStellarBody(.58, 0xffe0a0, 0xffa64d, [0, 0, 0]);
    remoteSystem.add(remoteStar.group);
    const makeOrbitGuide = ({
      semiMajorAxis, eccentricity = 0, inclination = 0, ascendingNode = 0,
      argumentOfPeriapsis = 0, tint, opacity, parent = remoteSystem,
    }) => {
      // Draw the same Keplerian path used by the moving body, not a decorative
      // circular torus that disagrees with the actual eccentric/inclined orbit.
      const segments = compact ? 96 : 160;
      const points = getKeplerianOrbitPath({
        semiMajorAxis, eccentricity, inclination, ascendingNode, argumentOfPeriapsis,
      }, segments).map(({ x, y, z }) => new THREE.Vector3(x, y, z));
      const geometry = new THREE.BufferGeometry().setFromPoints(points);
      const guide = new THREE.LineLoop(geometry, new THREE.LineBasicMaterial({
        color: tint, transparent: true, opacity, depthWrite: false,
      }));
      parent.add(guide);
      return guide;
    };
    const innerOrbitElements = {
      semiMajorAxis: 3.6, eccentricity: .16, inclination: .12,
      ascendingNode: .35, argumentOfPeriapsis: .42,
    };
    const moonOrbitElements = {
      semiMajorAxis: .92, eccentricity: .08, inclination: .28,
      ascendingNode: .7, argumentOfPeriapsis: .2,
    };
    const outerOrbitElements = {
      semiMajorAxis: 8.6, eccentricity: .31, inclination: .24,
      ascendingNode: -.4, argumentOfPeriapsis: .9,
    };
    // Orbital periods now follow Kepler's third law instead of arbitrary
    // animation speeds. The moon uses its planet's local gravitational scale.
    const innerMeanMotion = getKeplerianMeanMotion(innerOrbitElements.semiMajorAxis, 1);
    const moonMeanMotion = getKeplerianMeanMotion(moonOrbitElements.semiMajorAxis, .12);
    const outerMeanMotion = getKeplerianMeanMotion(outerOrbitElements.semiMajorAxis, 1);
    makeOrbitGuide({ ...innerOrbitElements, tint: 0x8c83ba, opacity: .28 });
    makeOrbitGuide({ ...outerOrbitElements, tint: 0x6a8caa, opacity: .2 });
    const innerOrbit = new THREE.Group();
    remoteSystem.add(innerOrbit);
    const planetG = makePlanet(.56, 0xd9a76b, UNIVERSE_PLANET_SURFACE_STYLES.planetG, 92.7);
    planetG.position.set(innerOrbitElements.semiMajorAxis, 0, 0);
    innerOrbit.add(planetG);
    const planetGMoonOrbit = new THREE.Group();
    planetGMoonOrbit.position.copy(planetG.position);
    innerOrbit.add(planetGMoonOrbit);
    const moonF = makePlanet(.16, 0xb4cbd2, 2, 97.1);
    moonF.position.set(.92, .08, 0);
    planetGMoonOrbit.add(moonF);
    makeOrbitGuide({ ...moonOrbitElements, tint: 0xa7d8e2, opacity: .24, parent: planetGMoonOrbit });
    const outerOrbit = new THREE.Group();
    remoteSystem.add(outerOrbit);
    const planetH = makePlanet(.82, 0x398b9a, UNIVERSE_PLANET_SURFACE_STYLES.planetH, 103.4);
    planetH.position.set(outerOrbitElements.semiMajorAxis, .12, 0);
    outerOrbit.add(planetH);
    const planetHAtmosphere = new THREE.Mesh(new THREE.SphereGeometry(.89, compact ? 20 : 32, compact ? 16 : 24),
      new THREE.MeshBasicMaterial({ color: 0x58cbdc, transparent: true, opacity: .12, side: THREE.BackSide, depthWrite: false }));
    planetHAtmosphere.position.copy(planetH.position);
    outerOrbit.add(planetHAtmosphere);
    const selectableObjects = [
      planetA, planetB, moon, planetC, planetD, moonC, moonD, planetE, planetF, moonE,
      planetG, moonF, planetH, galaxy, ellipticalGalaxy, barredGalaxy, irregularGalaxy,
      clusterGalaxyA, clusterGalaxyB, clusterGalaxyC, clusterGalaxyD,
      binaryStarA.core, binaryStarB.core, blueGiant.core, redGiant.core, remoteStar.core,
      pulsarCore, quasarCore, supernovaCore,
    ];
    planetG.userData.universeName = "Amber desert planet";
    moonF.userData.universeName = "Remote system moon";
    planetH.userData.universeName = "Turquoise ocean world";
    remoteStar.core.userData.universeName = "Remote system star";
    pulsarCore.userData.universeName = "Pulsar — rotating neutron star";
    quasarCore.userData.universeName = "Quasar — active galactic nucleus";
    supernovaCore.userData.universeName = "Supernova remnant";
    // Give every raycast target a stable, meaningful name so selection never
    // falls back to the unhelpful generic "Celestial object" label.
    const selectableNames = [
      [planetA, "Planet A — inner rocky world"],
      [planetB, "Planet B — ringed gas giant"],
      [moon, "Moon — inner system"],
      [planetC, "Planet C — crystal world"],
      [planetD, "Planet D — storm giant"],
      [moonC, "Moon C — outer system"],
      [moonD, "Moon D — outer system"],
      [planetE, "Planet E — ringed world"],
      [planetF, "Planet F — distant world"],
      [moonE, "Moon E — ringed planet satellite"],
      [galaxy, "Spiral galaxy"],
      [ellipticalGalaxy, "Elliptical galaxy"],
      [barredGalaxy, "Barred spiral galaxy"],
      [irregularGalaxy, "Irregular galaxy"],
      [clusterGalaxyA, "Galaxy cluster — spiral member"],
      [clusterGalaxyB, "Galaxy cluster — irregular member"],
      [clusterGalaxyC, "Galaxy cluster — barred member"],
      [clusterGalaxyD, "Galaxy cluster — dwarf member"],
      [binaryStarA.core, "Binary system — blue star"],
      [binaryStarB.core, "Binary system — red star"],
      [blueGiant.core, "Blue giant star with solar-flare loops"],
      [redGiant.core, "Red giant star"],
    ];
    selectableNames.forEach(([object, name]) => {
      if (!object.userData.universeName) object.userData.universeName = name;
    });

    // A deliberately sparse, multi-scale starfield: preserve cosmic depth while leaving generous dark space.
    const starLayers=[];
    const starColors=[new THREE.Color(0xffffff),new THREE.Color(0xc9b4ff),new THREE.Color(0x8ed9ed),new THREE.Color(0xffd8ed)];
    const addStarLayer=(count,depth,spread,size,opacity)=>{
      const positions=new Float32Array(count*3), colors=new Float32Array(count*3), sizes=new Float32Array(count);
      for(let i=0;i<count;i++){
        const seed=i+depth*137,rand=(n)=>{const v=Math.sin(seed*(n*127.1+311.7))*43758.5453;return v-Math.floor(v);};
        positions[i*3]=(rand(1)-.5)*spread; positions[i*3+1]=(rand(2)-.5)*spread*.62; positions[i*3+2]=depth-rand(3)*25;
        const c=starColors[Math.floor(rand(4)*starColors.length)]; colors.set([c.r,c.g,c.b],i*3); sizes[i]=size*(.55+rand(5)*1.8);
      }
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute("position",new THREE.BufferAttribute(positions,3)); geometry.setAttribute("color",new THREE.BufferAttribute(colors,3)); geometry.setAttribute("aSize",new THREE.BufferAttribute(sizes,1));
      const material=new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,vertexColors:true,
        uniforms:{uTime:{value:0},uOpacity:{value:opacity},uPixelRatio:{value:renderer.getPixelRatio()}},
        vertexShader:"attribute float aSize; varying vec3 vColor; varying float vTwinkle; varying float vBright; uniform float uTime; uniform float uPixelRatio; void main(){vColor=color;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uPixelRatio*(190.0/max(1.0,-mv.z)),1.0,8.5);float phase=position.x*3.7+position.y*5.1+position.z*1.9;vTwinkle=.72+.28*sin(uTime*(.55+fract(abs(position.x*7.13))*1.7)+phase);vBright=clamp(aSize*.42,0.0,1.0);}",
        fragmentShader:"varying vec3 vColor; varying float vTwinkle; varying float vBright; uniform float uOpacity; void main(){vec2 p=gl_PointCoord-.5;float d=length(p);float halo=exp(-d*d*17.0)*(1.0-smoothstep(.22,.48,d));float core=1.0-smoothstep(.015,.13,d);float spikeX=exp(-abs(p.x)*74.0)*exp(-abs(p.y)*9.0);float spikeY=exp(-abs(p.y)*74.0)*exp(-abs(p.x)*9.0);float diffraction=(spikeX+spikeY)*vBright*.22;float alpha=(halo*.34+core*.72+diffraction)*uOpacity*vTwinkle;gl_FragColor=vec4(vColor*(1.0+vBright*.3),alpha);}"
      });
      const points=new THREE.Points(geometry,material); universe.add(points); starLayers.push({points,material,depth});
    };
    addStarLayer(compact?560:1040,-9,58,compact?1.25:1.45,.56);
    addStarLayer(compact?310:560,-25,76,compact?.95:1.1,.38);
    addStarLayer(compact?145:260,-48,100,compact?.8:.9,.24);
    // A fourth, ultra-distant pin-star layer reinforces the sense of immense depth.
    addStarLayer(compact?70:140,-76,118,compact?.62:.72,.18);

    // A restrained volumetric dust field fills the gaps between star layers.
    // One point-cloud draw call adds depth without creating hundreds of meshes.
    const dustField = createCosmicDustField({
      count: compact ? 160 : 360,
      seed: 271828,
      spread: 78,
      depth: -31,
    });
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustField.positions, 3));
    dustGeometry.setAttribute("aSize", new THREE.BufferAttribute(dustField.sizes, 1));
    dustGeometry.setAttribute("aTint", new THREE.BufferAttribute(dustField.colors, 3));
    const dustMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: renderer.getPixelRatio() } },
      vertexShader: `attribute float aSize;
        attribute vec3 aTint;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vTint;
        varying float vPulse;
        void main() {
          vec3 drift = position;
          drift.x += sin(uTime * .055 + position.y * .12) * .12;
          drift.y += cos(uTime * .04 + position.x * .08) * .08;
          vec4 mv = modelViewMatrix * vec4(drift, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aSize * uPixelRatio * (128.0 / max(1.0, -mv.z)), 1.0, 10.0);
          vTint = aTint;
          vPulse = .72 + .28 * sin(uTime * .22 + position.x * .17 + position.z * .09);
        }`,
      fragmentShader: `varying vec3 vTint;
        varying float vPulse;
        void main() {
          vec2 p = gl_PointCoord - .5;
          float r = dot(p, p);
          float haze = exp(-r * 18.0) * (1.0 - smoothstep(.16, .25, r));
          float core = exp(-r * 72.0) * .22;
          float alpha = (haze * .16 + core) * vPulse;
          gl_FragColor = vec4(vTint, alpha);
        }`,
    });
    const cosmicDust = new THREE.Points(dustGeometry, dustMaterial);
    cosmicDust.frustumCulled = false;
    universe.add(cosmicDust);

    // Small, widely spaced constellations add scale without filling the whole viewport.
    const clusterPositions=[];
    for(let c=0;c<4;c++){const cx=(c-1.5)*8.2,cy=Math.sin(c*2.1)*4.2,cz=-22-c*8;for(let i=0;i<36;i++){const a=i*2.39996,r=Math.sqrt(i/95)*(1.1+(c%2)*.5);clusterPositions.push(cx+Math.cos(a)*r,cy+Math.sin(a)*r*.7,cz+(i%7)*.09);}}
    const clusterGeometry=new THREE.BufferGeometry(); clusterGeometry.setAttribute("position",new THREE.Float32BufferAttribute(clusterPositions,3));
    const clusters=new THREE.Points(clusterGeometry,new THREE.PointsMaterial({color:0xd9c7ff,size:compact?.035:.045,transparent:true,opacity:.28,depthWrite:false}));
    universe.add(clusters);

    // Three restrained comet passes add scale and motion to the deep field.
    // Each uses a tiny emissive head and a tapered, low-opacity trail.
    const comets = Array.from({ length: 3 }, (_, index) => {
      const comet = new THREE.Group();
      comet.userData.orbit = {
        radiusX: 9 + index * 3.2,
        radiusY: 3.8 + index * 1.15,
        depth: -17 - index * 9,
        phase: index * 2.17,
      };
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(.055 + index * .012, 10, 8),
        new THREE.MeshBasicMaterial({
          color: index === 1 ? 0xa9e7f2 : 0xe5d8ff,
          transparent: true,
          opacity: .92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const trailGeometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-3.8, 0, 0),
        new THREE.Vector3(-2.7, 0, 0),
        new THREE.Vector3(-1.6, 0, 0),
        new THREE.Vector3(-.65, 0, 0),
        new THREE.Vector3(-.12, 0, 0),
      ]);
      const trail = new THREE.Line(
        trailGeometry,
        new THREE.LineBasicMaterial({
          color: index === 1 ? 0x6fbacb : 0x9f85d8,
          transparent: true,
          opacity: .32,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      comet.add(trail, head);
      universe.add(comet);
      return comet;
    });


    // Large-scale cosmic web: faint filaments connect distant galaxy-cluster nodes.
    // This is an artistic visualization of observed large-scale structure, not a literal map.
    const cosmicWeb = new THREE.Group();
    universe.add(cosmicWeb);
    const filamentMaterial = new THREE.MeshBasicMaterial({
      color: 0x9a82d8, transparent: true, opacity: compact ? 0.12 : 0.17,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const filamentPaths = [
      [[-18,7,-58],[-12,5,-54],[-7,3,-52],[0,1,-50],[8,4,-53],[15,7,-58],[21,8,-62]],
      [[-18,7,-58],[-16,1,-55],[-12,-5,-56],[-7,-9,-60]],
      [[-7,3,-52],[-5,-2,-57],[-2,-7,-62],[4,-10,-66]],
      [[0,1,-50],[4,0,-55],[9,-2,-60],[14,-5,-65],[19,-8,-70]],
      [[8,4,-53],[9,9,-59],[13,12,-65],[18,13,-72]],
      [[-12,-5,-56],[-6,-4,-63],[0,-3,-68],[7,-1,-73]],
      [[-2,-7,-62],[2,-3,-68],[6,2,-73],[10,7,-78]],
    ];
    filamentPaths.forEach((path) => {
      const curve = new THREE.CatmullRomCurve3(path.map(([x,y,z]) => new THREE.Vector3(x,y,z)));
      const filament = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, compact ? 0.025 : 0.032, 5, false), filamentMaterial);
      cosmicWeb.add(filament);
    });
    const clusterNodePositions = [
      [-18,7,-58],[-7,3,-52],[0,1,-50],[8,4,-53],[15,7,-58],
      [-12,-5,-56],[-2,-7,-62],[7,-1,-73],[18,13,-72],[19,-8,-70],
    ];
    const nodeGeometry = new THREE.BufferGeometry();
    nodeGeometry.setAttribute("position", new THREE.Float32BufferAttribute(clusterNodePositions.flat(), 3));
    // Cluster centres are pin-point stars, not large glowing beads.
    const nodeMaterial = new THREE.PointsMaterial({
      color: 0xe9ddff, size: compact ? 0.025 : 0.035, transparent: true,
      opacity: 0.62, sizeAttenuation: true, depthWrite: false,
    });
    const clusterNodes = new THREE.Points(nodeGeometry, nodeMaterial);
    cosmicWeb.add(clusterNodes);

    // A distant black hole with a hot, tilted accretion disk anchors the far field.
    const blackHole = new THREE.Group();
    blackHole.position.set(1.8, -5.8, -49);
    universe.add(blackHole);
    const eventHorizon = new THREE.Mesh(
      new THREE.SphereGeometry(1.28, compact ? 32 : 56, compact ? 24 : 40),
      new THREE.MeshBasicMaterial({ color: 0x020107 })
    );
    blackHole.add(eventHorizon);
    const diskMaterial = new THREE.MeshBasicMaterial({
      color: 0xb58aff, transparent: true, opacity: .72,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const disk = new THREE.Mesh(new THREE.TorusGeometry(2.05, .34, 12, compact ? 80 : 144), diskMaterial);
    disk.rotation.set(1.18, .12, -.2);
    blackHole.add(disk);
    const innerDisk = new THREE.Mesh(
      new THREE.TorusGeometry(1.62, .12, 10, compact ? 72 : 120),
      new THREE.MeshBasicMaterial({ color: 0xf0c4ff, transparent: true, opacity: .58, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    innerDisk.rotation.copy(disk.rotation);
    blackHole.add(innerDisk);
    const lensHalo = new THREE.Mesh(
      new THREE.SphereGeometry(1.48, compact ? 24 : 40, compact ? 18 : 28),
      new THREE.MeshBasicMaterial({ color: 0x5b3b91, transparent: true, opacity: .16, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    blackHole.add(lensHalo);

    // A restrained asteroid belt gives the ringed system a physical scale cue.
    const asteroidField = new THREE.Group();
    asteroidField.position.copy(planetC.position);
    universe.add(asteroidField);
    const asteroidGeometry = new THREE.DodecahedronGeometry(.055, 0);
    const asteroidMaterial = new THREE.MeshStandardMaterial({ color: 0x93879f, roughness: 1, metalness: .12 });
    const asteroidCount = compact ? 90 : 170;
    const asteroids = new THREE.InstancedMesh(asteroidGeometry, asteroidMaterial, asteroidCount);
    const asteroidDummy = new THREE.Object3D();
    for (let i = 0; i < asteroidCount; i++) {
      const angle = i / asteroidCount * Math.PI * 2;
      const radius = 4.55 + Math.sin(i * 12.71) * .42;
      asteroidDummy.position.set(Math.cos(angle) * radius, Math.sin(i * 4.17) * .22, Math.sin(angle) * radius * .72);
      const scale = .45 + ((i * 17) % 11) / 12;
      asteroidDummy.scale.set(scale, scale * (.55 + (i % 3) * .18), scale);
      asteroidDummy.rotation.set(i * .7, i * 1.13, i * .31);
      asteroidDummy.updateMatrix();
      asteroids.setMatrixAt(i, asteroidDummy.matrix);
    }
    asteroidField.add(asteroids);

    const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const compactQuery = window.matchMedia?.("(max-width: 760px)");
    const onMotionChange = (event) => { reducedMotion = event.matches; };
    const onCompactChange = (event) => { compact = event.matches; resize(); };
    motionQuery?.addEventListener?.("change", onMotionChange);
    compactQuery?.addEventListener?.("change", onCompactChange);
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let dragging = false;
    let dragX = 0;
    let dragY = 0;
    // Preserve rotational energy after release for a more tactile 3D camera.
    let angularVelocityYaw = 0;
    let angularVelocityPitch = 0;
    const shell = host.closest(".shell");
    const isBackgroundTarget = (target) => target === shell || target?.classList?.contains("space-background") || Boolean(target?.closest?.(".main-panel"));
    const onPointerDown = (event) => {
      // Touch taps can select celestial objects, but never start a drag or
      // cancel the browser's normal page-scrolling gesture.
      if ((event.pointerType === "touch" && !event.isPrimary)
        || (event.pointerType === "mouse" && event.button !== 0)) return;
      if (!isBackgroundTarget(event.target) || event.target?.closest?.("button,a,input,textarea,select,[contenteditable=true]")) return;
      const rect = host.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return;
      pointerNdc.set(((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1);
      raycaster.setFromCamera(pointerNdc, camera);
      const hit = raycaster.intersectObjects(selectableObjects, false)[0];
      if (hit) {
        const worldPosition = hit.object.getWorldPosition(new THREE.Vector3());
        cameraTargetGoal.copy(worldPosition);
        const objectName = hit.object.userData.universeName || "Celestial object";
        cameraDistanceGoal = objectName.toLowerCase().includes("galaxy") ? 23
          : THREE.MathUtils.clamp((hit.object.geometry?.parameters?.radius || .8) * 4.8 + 4, 9, 20);
        window.dispatchEvent(new CustomEvent("aahana-universe-selection", { detail: objectName }));
        dragging = false;
        return;
      }
      // A touch miss is intentionally inert: scrolling remains native and
      // taps on empty space do not unexpectedly rotate the camera.
      if (event.pointerType === "touch") return;
      window.dispatchEvent(new CustomEvent("aahana-universe-selection", { detail: "" }));
      dragging = true;
      dragX = event.clientX;
      dragY = event.clientY;
    };
    const onPointerMove = (event) => {
      if (dragging) {
        const dx = event.clientX - dragX;
        const dy = event.clientY - dragY;
        dragX = event.clientX;
        dragY = event.clientY;
        const yawDelta = -dx * 0.004;
        const pitchDelta = dy * 0.003;
        cameraYaw += yawDelta;
        cameraPitch = THREE.MathUtils.clamp(cameraPitch + pitchDelta, -0.7, 0.7);
        angularVelocityYaw = yawDelta;
        angularVelocityPitch = pitchDelta;
        if (event.cancelable) event.preventDefault();
        return;
      }
      const rect = host.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right
        && event.clientY >= rect.top && event.clientY <= rect.bottom;
      pointer.tx = inside ? ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 0.42 : 0;
      pointer.ty = inside ? ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 0.16 : 0;
    };
    const onPointerUp = () => { dragging = false; };
    // Preserve normal document scrolling; use the conventional Ctrl/trackpad-pinch gesture to zoom.
    const onWheel = (event) => {
      // The listener is attached at window capture so pinch-to-zoom is observed
      // consistently, but it must never intercept gestures outside this canvas.
      if (!host.contains(event.target) || !event.ctrlKey
        || event.target?.closest?.("input,textarea,select,[contenteditable=true]")) return;
      cameraDistanceGoal = THREE.MathUtils.clamp(cameraDistanceGoal + Math.sign(event.deltaY) * 1.4, 9, 32);
      if (event.cancelable) event.preventDefault();
    };
    window.addEventListener("pointerdown", onPointerDown, { capture: true, passive: false });
    window.addEventListener("pointermove", onPointerMove, { capture: true, passive: false });
    window.addEventListener("pointerup", onPointerUp, true);
    window.addEventListener("pointercancel", onPointerUp, true);
    window.addEventListener("wheel", onWheel, { capture: true, passive: false });
    const onUniverseControl = (event) => {
      if (event.detail === "reset") {
        cameraYaw = 0; cameraPitch = 0; cameraDistance = 20; cameraDistanceGoal = 20;
        angularVelocityYaw = 0; angularVelocityPitch = 0;
        cameraTargetGoal.set(0, 1.3, -5.5);
        window.dispatchEvent(new CustomEvent("aahana-universe-selection", { detail: "" }));
      } else if (event.detail === "zoomIn") cameraDistanceGoal = Math.max(9, cameraDistanceGoal - 2);
      else if (event.detail === "zoomOut") cameraDistanceGoal = Math.min(32, cameraDistanceGoal + 2);
    };
    window.addEventListener("aahana-universe-control", onUniverseControl);
    let frame = 0;
    let last = 0;
    let disposed = false;
    let inView = true;
    let visibilityObserver = null;
    let contextLost = false;
    const onContextLost = (event) => {
      event.preventDefault();
      contextLost = true;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      host.dataset.universeContext = "lost";
    };
    const onContextRestored = () => {
      if (disposed) return;
      contextLost = false;
      delete host.dataset.universeContext;
      resize();
      if (inView && !document.hidden && !frame) {
        last = 0;
        frame = requestAnimationFrame(draw);
      }
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost, false);
    renderer.domElement.addEventListener("webglcontextrestored", onContextRestored, false);
    const onVisibilityChange = () => {
      if (document.hidden) {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
      } else if (!disposed && !contextLost && inView && !frame) {
        last = 0;
        frame = requestAnimationFrame(draw);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      syncCelestialLayout();
      activeRenderProfile = readRenderProfile();
      renderer.setPixelRatio(activeRenderProfile.pixelRatio);
      const pixelRatio = renderer.getPixelRatio();
      // Star point sizes are expressed in physical pixels by the custom shader.
      // Keep them synchronized when a compact breakpoint or display scale changes.
      starLayers.forEach(({ material }) => {
        if (material.uniforms.uPixelRatio) material.uniforms.uPixelRatio.value = pixelRatio;
      });
      dustMaterial.uniforms.uPixelRatio.value = pixelRatio;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.fov = compact ? 48 : 43;
      camera.updateProjectionMatrix();
    };
    const syncCelestialLayout = () => {
      const place = (object, key) => object.position.set(...getUniverseCelestialPosition(key, { compact }));
      place(planetA, "planetA");
      place(planetB, "planetB");
      place(moon, "moonB");
      place(planetC, "planetC");
      place(planetD, "planetD");
      place(planetE, "planetE");
      place(planetF, "planetF");
      place(moonC, "moonC");
      place(moonD, "moonD");
      planetRing.position.copy(planetA.position);
      ringsC.position.copy(planetC.position);
      ringsD.position.copy(planetD.position);
      ringsE.position.copy(planetE.position);
      atmosphereA.position.copy(planetA.position);
      atmosphereB.position.copy(planetB.position);
      atmosphereC.position.copy(planetC.position);
      atmosphereD.position.copy(planetD.position);
      atmosphereE.position.copy(planetE.position);
      atmosphereF.position.copy(planetF.position);
      asteroidField.position.copy(planetC.position);
      moonE.position.set(planetE.position.x + 1.55, planetE.position.y + .28, planetE.position.z + .72);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    if (typeof IntersectionObserver !== "undefined") {
      visibilityObserver = new IntersectionObserver(([entry]) => {
        inView = Boolean(entry?.isIntersecting);
        if (!inView) {
          if (frame) cancelAnimationFrame(frame);
          frame = 0;
        } else if (!disposed && !contextLost && !document.hidden && !frame) {
          last = 0;
          frame = requestAnimationFrame(draw);
        }
      }, { threshold: 0.01 });
      visibilityObserver.observe(host);
    }
    resize();
    const clock = new THREE.Clock();
    const draw = (time) => {
      if (disposed || contextLost || document.hidden || !inView) { frame = 0; return; }
      frame = requestAnimationFrame(draw);
      if (time - last < activeRenderProfile.frameIntervalMs) return;
      const frameScale = last ? Math.min((time - last) / 16.67, 2) : 1;
      last = time;
      const elapsed = clock.getElapsedTime();
      if (!dragging && !reducedMotion) {
        cameraYaw += angularVelocityYaw * frameScale;
        cameraPitch = THREE.MathUtils.clamp(cameraPitch + angularVelocityPitch * frameScale, -0.7, 0.7);
        const inertia = Math.pow(0.88, frameScale);
        angularVelocityYaw *= inertia;
        angularVelocityPitch *= inertia;
        if (Math.abs(angularVelocityYaw) < 0.00004) angularVelocityYaw = 0;
        if (Math.abs(angularVelocityPitch) < 0.00004) angularVelocityPitch = 0;
      }
      pointer.x += (pointer.tx - pointer.x) * 0.035;
      pointer.y += (pointer.ty - pointer.y) * 0.035;
      cameraTarget.lerp(cameraTargetGoal, 0.045);
      cameraDistance += (cameraDistanceGoal - cameraDistance) * 0.075;
      camera.position.x = cameraTarget.x + Math.sin(cameraYaw) * cameraDistance;
      camera.position.y = cameraTarget.y + 1 + Math.sin(cameraPitch) * cameraDistance * 0.35;
      camera.position.z = cameraTarget.z + Math.cos(cameraYaw) * cameraDistance;
      camera.lookAt(cameraTarget);
      if (!reducedMotion) {
        // The cosmos moves around the observer: slow parallax, drifting clouds and stellar light.
        const approach = 0.5 - 0.5 * Math.cos(elapsed * 0.075);
        // A real, legible forward arrival: the complete spatial field advances toward
        // the observer, then eases back before the next approach cycle.
        universeFlow.position.z = 1.4 + approach * 3.8;
        universeFlow.scale.setScalar(1.025 + approach * 0.045);
        universe.rotation.y = Math.sin(elapsed * 0.035) * 0.018 + pointer.x * 0.035;
        universe.rotation.x = Math.sin(elapsed * 0.025) * 0.009 - pointer.y * 0.025;
        nebulaMaterials.forEach((material, index) => { material.uniforms.uTime.value = elapsed + index * 7.0; });
        auroraMaterials.forEach((material, index) => { material.uniforms.uTime.value = elapsed + index * 11.0; });
        atmosphereMaterials.forEach((material, index) => { material.uniforms.uTime.value = elapsed + index * 2.3; });
        planetaryCloudMaterials.forEach((material, index) => { material.uniforms.uTime.value = elapsed + index * 9.0; });
        oceanCloudDeck.rotation.y = elapsed * .009;
        stormCloudDeck.rotation.y = -elapsed * .006;
        galaxyMaterial.uniforms.uTime.value = elapsed;
        ellipticalGalaxyMaterial.uniforms.uTime.value = elapsed;
        barredGalaxy.userData.galaxyMaterial.uniforms.uTime.value = elapsed;
        irregularGalaxy.userData.galaxyMaterial.uniforms.uTime.value = elapsed;
        remoteSystem.rotation.y = elapsed * .008;
        const innerPosition = getKeplerianPosition({
          ...innerOrbitElements, meanAnomaly: elapsed * innerMeanMotion,
        });
        planetG.position.set(innerPosition.x, innerPosition.y, innerPosition.z);
        planetGMoonOrbit.position.copy(planetG.position);
        const moonPosition = getKeplerianPosition({
          ...moonOrbitElements, meanAnomaly: elapsed * moonMeanMotion,
        });
        moonF.position.set(moonPosition.x, moonPosition.y, moonPosition.z);
        const outerPosition = getKeplerianPosition({
          ...outerOrbitElements, meanAnomaly: -elapsed * outerMeanMotion,
        });
        planetH.position.set(outerPosition.x, outerPosition.y, outerPosition.z);
        planetHAtmosphere.position.copy(planetH.position);
        planetG.rotation.y = elapsed * .035;
        planetH.rotation.y = -elapsed * .026;
        pulsar.rotation.set(elapsed * .08, elapsed * .62, elapsed * .13);
        pulsarCore.rotation.y = elapsed * .9;
        quasarDisk.rotation.z = elapsed * .16;
        quasar.rotation.y = Math.sin(elapsed * .12) * .08;
        const remnantPulse = 1.0 + .12 * Math.sin(elapsed * .42);
        supernovaShell.scale.setScalar(remnantPulse);
        supernovaShock.scale.setScalar(1.0 + .08 * Math.sin(elapsed * .31 + .8));
        supernovaShellMaterial.opacity = .12 + .045 * (0.5 + 0.5 * Math.sin(elapsed * .42));
        solarFlareLoops.forEach((loop, index) => { loop.rotation.y += .0015 * (index + 1); loop.scale.setScalar(1 + Math.sin(elapsed * .7 + index) * .035); });
        binaryStarA.group.position.set(Math.cos(elapsed * .34) * .56, Math.sin(elapsed * .34) * .12, Math.sin(elapsed * .34) * .24);
        binaryStarB.group.position.set(-Math.cos(elapsed * .34) * .56, -Math.sin(elapsed * .34) * .12, -Math.sin(elapsed * .34) * .24);
        binaryStarA.corona.scale.setScalar(1 + Math.sin(elapsed * 1.7) * .035);
        binaryStarB.corona.scale.setScalar(1 + Math.sin(elapsed * 2.1 + 1.2) * .045);
        blueGiant.corona.scale.setScalar(1 + Math.sin(elapsed * .8) * .025);
        redGiant.corona.scale.setScalar(1 + Math.sin(elapsed * .62 + .8) * .03);
        dustMaterial.uniforms.uTime.value = elapsed;
        starLayers.forEach(({material, depth}) => { material.uniforms.uTime.value = elapsed + Math.abs(depth) * 0.04; });
        [planetA,planetB,moon,planetC,planetD,moonC,moonD,planetE,planetF,moonE,planetG,moonF,planetH].forEach((body)=>{
          const shader=body.material.userData.surfaceShader;
          if(shader) shader.uniforms.uSurfaceTime.value=elapsed;
        });
        planetA.rotation.y = elapsed * 0.025;
        planetB.rotation.y = -elapsed * 0.018;
        atmosphereA.rotation.y = elapsed * 0.025;
        atmosphereB.rotation.y = -elapsed * 0.018;
        planetC.rotation.y = elapsed * 0.012;
        planetD.rotation.y = -elapsed * 0.009;
        planetE.rotation.y = elapsed * 0.017;
        planetF.rotation.y = -elapsed * 0.021;
        moonE.rotation.y = elapsed * 0.055;
        moonE.position.set(planetE.position.x + Math.cos(elapsed * .11) * 1.55, planetE.position.y + Math.sin(elapsed * .11) * .28, planetE.position.z + Math.sin(elapsed * .11) * .72);
        moonC.rotation.y = elapsed * 0.04;
        moonD.rotation.y = -elapsed * 0.03;
        atmosphereC.rotation.y = elapsed * 0.012;
        atmosphereD.rotation.y = -elapsed * 0.009;
        atmosphereE.rotation.y = elapsed * 0.017;
        atmosphereF.rotation.y = -elapsed * 0.021;
        ringsC.rotation.y = Math.sin(elapsed * 0.025) * 0.025;
        ringsD.rotation.y = Math.cos(elapsed * 0.018) * 0.02;
        ringsE.rotation.y = Math.sin(elapsed * 0.021) * 0.018;
        planetRing.rotation.z = -0.32 + Math.sin(elapsed * 0.08) * 0.025;
        clusters.rotation.y = Math.sin(elapsed * 0.06) * 0.025;
        cosmicWeb.rotation.y = Math.sin(elapsed * 0.018) * 0.012;
        disk.rotation.z = -.2 + elapsed * .018;
        innerDisk.rotation.z = -.2 - elapsed * .026;
        asteroidField.rotation.y = elapsed * .012;
        comets.forEach((comet) => {
          const { radiusX, radiusY, depth, phase } = comet.userData.orbit;
          const angle = elapsed * .035 + phase;
          comet.position.set(
            Math.sin(angle) * radiusX,
            Math.cos(angle * .74) * radiusY,
            depth + Math.sin(angle * .5) * 2.5,
          );
          const tangentX = Math.cos(angle) * radiusX;
          const tangentY = -Math.sin(angle * .74) * radiusY * .74;
          comet.rotation.z = Math.atan2(tangentY, tangentX);
        });
      }
      renderer.render(scene, camera);
    };
    if (inView && !document.hidden) frame = requestAnimationFrame(draw);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost, false);
      renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored, false);
      delete host.dataset.universeContext;
      motionQuery?.removeEventListener?.("change", onMotionChange);
      compactQuery?.removeEventListener?.("change", onCompactChange);
      observer.disconnect();
      visibilityObserver?.disconnect();
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("pointermove", onPointerMove, true);
      window.removeEventListener("pointerup", onPointerUp, true);
      window.removeEventListener("pointercancel", onPointerUp, true);
      window.removeEventListener("wheel", onWheel, true);
      window.removeEventListener("aahana-universe-control", onUniverseControl);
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