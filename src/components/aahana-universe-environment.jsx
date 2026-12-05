"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as THREE from "three";
import { getUniverseRenderProfile } from "@/lib/universe/render-quality.mjs";
import { buildRealMissionLayer, COSMIC_BUDGET } from "@/lib/universe/real-mission-layer.mjs";

export default function AahanaUniverseEnvironment() {
  const hostRef = useRef(null);
  const [selectedFact, setSelectedFact] = useState(null);
  const [darkMatterEnabled, setDarkMatterEnabled] = useState(false);
  const [darkEnergyEnabled, setDarkEnergyEnabled] = useState(false);
  const [overlayRoot, setOverlayRoot] = useState(null);

  useEffect(() => {
    if (hostRef.current?.closest(".space-background")) setOverlayRoot(document.body);
  }, []);

  useEffect(() => {
    const onSelection = (event) => setSelectedFact(event.detail || null);
    window.addEventListener("aahana-universe-selection-detail", onSelection);
    return () => window.removeEventListener("aahana-universe-selection-detail", onSelection);
  }, []);

  const setLayer = (layer, enabled) => {
    if (layer === "darkMatter") setDarkMatterEnabled(enabled);
    if (layer === "darkEnergy") setDarkEnergyEnabled(enabled);
    window.dispatchEvent(new CustomEvent("aahana-universe-layer", { detail: { layer, enabled } }));
  };
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    let compact = window.matchMedia?.("(max-width: 760px)").matches === true;
    const renderProfile = () => getUniverseRenderProfile({ compact, devicePixelRatio: window.devicePixelRatio || 1, deviceMemory: navigator.deviceMemory, hardwareConcurrency: navigator.hardwareConcurrency });
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !compact, powerPreference: "high-performance" });
    } catch (error) {
      console.error("Aahana Universe WebGL initialization failed", error);
      host.dataset.universeFallback = "true";
      host.closest(".space-background")?.classList.add("universe-webgl-fallback");
      return undefined;
    }
    renderer.setPixelRatio(renderProfile().pixelRatio);
    renderer.setClearColor(0x07050d, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.className = "aahana-universe-canvas";
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.appendChild(renderer.domElement);
    const authUniverse = host.closest(".auth-universe");
    authUniverse?.classList.add("universe-webgl-active");

    const scene = new THREE.Scene();
    const universeFlow = new THREE.Group();
    scene.add(universeFlow);
    scene.fog = new THREE.FogExp2(0x090713, 0.012);
    const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 100);
    let cameraYaw = 0;
    let cameraPitch = 0;
    let cameraDistance = 20;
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

    // A distant spiral galaxy gives the starfield a recognizable cosmic landmark.
    const galaxyMaterial = new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,side:THREE.DoubleSide,
      uniforms:{uTime:{value:0}},
      vertexShader:nebulaVertex,
      fragmentShader:"varying vec2 vUv; uniform float uTime; void main(){vec2 p=(vUv-.5)*2.0;float r=length(p);float a=atan(p.y,p.x);float arms=cos(a*3.0-r*13.0+sin(r*8.0)*.7-uTime*.025);float disk=exp(-r*3.1)*(1.0-smoothstep(.08,1.0,r));float core=exp(-r*r*38.0);float dust=smoothstep(.28,.9,arms)*disk;float alpha=clamp(dust*.42+core*.7,0.,.68);vec3 col=mix(vec3(.18,.34,.58),vec3(.72,.48,1.0),dust);col=mix(col,vec3(1.0,.78,.92),core*.85);gl_FragColor=vec4(col,alpha);}"
    });
    const galaxy = new THREE.Mesh(new THREE.PlaneGeometry(19,12),galaxyMaterial);
    galaxy.position.set(-5.2,3.0,-38); galaxy.rotation.z=-.32; universe.add(galaxy);

    // A distant black hole: dark event horizon, narrow photon ring and a turbulent,
    // inclined accretion disk. This is a cinematic scientific visualization, not a simulation.
    const blackHole = new THREE.Group();
    blackHole.position.set(13.2,-3.6,-49);
    universe.add(blackHole);
    const eventHorizon = new THREE.Mesh(
      new THREE.SphereGeometry(1.06,compact?32:56,compact?24:40),
      new THREE.MeshBasicMaterial({color:0x010107})
    );
    blackHole.add(eventHorizon);
    const photonRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.17,.045,8,128),
      new THREE.MeshBasicMaterial({color:0xe6caff,transparent:true,opacity:.78,blending:THREE.AdditiveBlending,depthWrite:false})
    );
    photonRing.rotation.x=1.16;
    blackHole.add(photonRing);
    const diskMaterial = new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      uniforms:{uTime:{value:0}},
      vertexShader:nebulaVertex,
      fragmentShader:"varying vec2 vUv; uniform float uTime; void main(){vec2 p=(vUv-.5)*2.0;float r=length(p);float a=atan(p.y,p.x);float turbulence=sin(a*17.0+r*48.0-uTime*2.1)*cos(a*7.0-r*26.0+uTime*.7);float inner=smoothstep(.20,.34,r);float outer=1.0-smoothstep(.78,1.0,r);float bands=.58+.42*turbulence;float hot=exp(-pow((r-.38)*8.0,2.0));float alpha=inner*outer*(.16+.27*max(0.0,bands)+hot*.32);vec3 cool=vec3(.34,.46,.92);vec3 violet=vec3(.68,.39,1.0);vec3 hotColor=vec3(1.0,.72,.48);vec3 color=mix(cool,violet,smoothstep(.2,.8,r));color=mix(color,hotColor,hot*.72);gl_FragColor=vec4(color,alpha);}"
    });
    const accretionDisk = new THREE.Mesh(new THREE.RingGeometry(1.28,3.18,160,8),diskMaterial);
    accretionDisk.rotation.set(1.18,.12,-.16);
    blackHole.add(accretionDisk);
    blackHole.userData.universeName="Black hole";
    eventHorizon.userData.universeName="Black hole";
    const lensArcMaterial = new THREE.MeshBasicMaterial({color:0x9c86df,transparent:true,opacity:.18,blending:THREE.AdditiveBlending,depthWrite:false});
    const lensArc = new THREE.Mesh(new THREE.TorusGeometry(2.92,.012,5,144),lensArcMaterial);
    lensArc.rotation.set(1.18,.12,-.16);
    blackHole.add(lensArc);

    // A faint comet with a compact nucleus and a curved ion/dust tail.
    const comet = new THREE.Group();
    const cometNucleus = new THREE.Mesh(
      new THREE.SphereGeometry(.075,16,12),
      new THREE.MeshStandardMaterial({color:0xe8ddf7,emissive:0x9b7bd8,emissiveIntensity:.7,roughness:.8})
    );
    comet.add(cometNucleus);
    const cometCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.5,.56,0),new THREE.Vector3(-1.65,.31,.05),
      new THREE.Vector3(-.82,.13,.02),new THREE.Vector3(-.12,0,0)
    ]);
    const cometTail = new THREE.Mesh(
      new THREE.TubeGeometry(cometCurve,36,.018,5,false),
      new THREE.MeshBasicMaterial({color:0x9c9be8,transparent:true,opacity:.48,blending:THREE.AdditiveBlending,depthWrite:false})
    );
    comet.add(cometTail);
    comet.position.set(-7.5,5.4,-23);
    universe.add(comet);


    // Procedural surface maps add cloud bands, mineral variation and crater detail
    // without external image dependencies or large downloaded texture assets.
    const makeSurfaceTexture=(baseHex,seed,style)=>{
      const canvas=document.createElement("canvas");
      canvas.width=compact?256:512; canvas.height=compact?128:256;
      const context=canvas.getContext("2d");
      if(!context) return null;
      const image=context.createImageData(canvas.width,canvas.height);
      const base=new THREE.Color(baseHex);
      const baseR=Math.round(base.r*255),baseG=Math.round(base.g*255),baseB=Math.round(base.b*255);
      for(let y=0;y<canvas.height;y++){
        const v=y/canvas.height;
        for(let x=0;x<canvas.width;x++){
          const u=x/canvas.width;
          const broad=Math.sin(x*.018+Math.sin(y*.021+seed)*2.1+seed)*.48;
          const medium=Math.sin(y*.073+Math.sin(x*.014+seed)*1.5)*.28;
          const fine=Math.sin((x+y)*.19+seed)*.12+Math.cos((x-y)*.11-seed)*.1;
          const clouds=style==="gas"?Math.sin(v*Math.PI*36+Math.sin(u*Math.PI*7+seed)*1.65)*.15:0;
          const terrain=style==="rocky"?(broad+medium+fine)*.34:(broad+medium+fine)*.18+clouds;
          const offset=terrain*255;
          const index=(y*canvas.width+x)*4;
          image.data[index]=Math.max(0,Math.min(255,baseR+offset));
          image.data[index+1]=Math.max(0,Math.min(255,baseG+offset*.82));
          image.data[index+2]=Math.max(0,Math.min(255,baseB+offset*1.08));
          image.data[index+3]=255;
        }
      }
      context.putImageData(image,0,0);
      if(style==="rocky"){
        const random=(n)=>{const value=Math.sin((n+1)*(seed*91.73+17.31))*43758.5453;return value-Math.floor(value);};
        for(let i=0;i<(compact?18:42);i++){
          const x=random(i*3+1)*canvas.width,y=random(i*3+2)*canvas.height,r=1.2+random(i*3+3)*(compact?5:9);
          const crater=context.createRadialGradient(x-r*.22,y-r*.22,r*.12,x,y,r);
          crater.addColorStop(0,"rgba(8,7,18,.34)");
          crater.addColorStop(.58,"rgba(16,13,25,.17)");
          crater.addColorStop(.82,"rgba(222,208,232,.12)");
          crater.addColorStop(1,"rgba(5,5,12,0)");
          context.fillStyle=crater;context.beginPath();context.arc(x,y,r,0,Math.PI*2);context.fill();
        }
      }
      const texture=new THREE.CanvasTexture(canvas);
      texture.colorSpace=THREE.SRGBColorSpace;
      texture.wrapS=THREE.RepeatWrapping;
      texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
      return texture;
    };
    const makePlanet=(radius,color,seed,style="rocky")=>{
      const texture=makeSurfaceTexture(color,seed,style);
      const material=new THREE.MeshStandardMaterial({
        color:0xffffff,map:texture,bumpMap:texture,bumpScale:style==="gas"?.018:.065,
        roughness:style==="gas"?.94:.86,metalness:.025
      });
      return new THREE.Mesh(new THREE.SphereGeometry(radius,compact?28:48,compact?20:36),material);
    };
    const planetA=makePlanet(1.18,0x65518e,4.1,"gas"); planetA.position.set(8.0,3.5,-21); universe.add(planetA);
    const planetRing=new THREE.Mesh(new THREE.RingGeometry(1.48,2.05,96),new THREE.MeshBasicMaterial({color:0xb69bdf,transparent:true,opacity:.36,side:THREE.DoubleSide,depthWrite:false}));
    planetRing.position.copy(planetA.position); planetRing.rotation.set(1.12,.18,-.32); universe.add(planetRing);
    const planetB=makePlanet(1.7,0x285d70,9.2,"rocky"); planetB.position.set(-10,-2.8,-34); universe.add(planetB);
    const moon=makePlanet(.34,0xc0a8d9,17.3,"rocky"); moon.position.set(-7.8,-1.5,-28); universe.add(moon);

    // A sparse, tilted asteroid belt: hundreds of individually scaled fragments,
    // deliberately tiny against the planet so the scene retains believable scale.
    const asteroidBelt = new THREE.Group();
    asteroidBelt.position.copy(planetA.position);
    asteroidBelt.rotation.set(.22,.08,-.17);
    universe.add(asteroidBelt);
    const asteroidCount = compact ? 110 : 260;
    const asteroidGeometry = new THREE.DodecahedronGeometry(.055,0);
    const asteroidMaterial = new THREE.MeshStandardMaterial({color:0x8c819a,roughness:1,metalness:.04});
    const asteroids = new THREE.InstancedMesh(asteroidGeometry,asteroidMaterial,asteroidCount);
    const asteroidDummy = new THREE.Object3D();
    for(let i=0;i<asteroidCount;i++){
      const seed=i+1;
      const random=(n)=>{const v=Math.sin(seed*(n*91.73+17.31))*43758.5453;return v-Math.floor(v);};
      const angle=random(1)*Math.PI*2;
      const radius=2.65+random(2)*.9;
      asteroidDummy.position.set(Math.cos(angle)*radius,(random(3)-.5)*.24,Math.sin(angle)*radius);
      asteroidDummy.rotation.set(random(4)*Math.PI,random(5)*Math.PI,random(6)*Math.PI);
      const scale=.28+random(7)*1.35;
      asteroidDummy.scale.set(scale,scale*(.55+random(8)*.6),scale);
      asteroidDummy.updateMatrix();
      asteroids.setMatrixAt(i,asteroidDummy.matrix);
    }
    asteroids.instanceMatrix.needsUpdate=true;
    asteroidBelt.add(asteroids);

    // Thin Fresnel-lit atmospheric rims give the worlds a planetary horizon,
    // rather than the flat, uniformly glowing appearance of coloured bubbles.
    const atmosphereVertex = "varying vec3 vNormal; varying vec3 vView; void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vNormal=normalize(normalMatrix*normal);vView=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}";
    const makeAtmosphere = (planet, tint, scale) => {
      const material = new THREE.ShaderMaterial({
        transparent:true, side:THREE.BackSide, blending:THREE.AdditiveBlending,
        depthWrite:false,
        uniforms:{uTint:{value:new THREE.Color(tint)}},
        vertexShader:atmosphereVertex,
        fragmentShader:"varying vec3 vNormal; varying vec3 vView; uniform vec3 uTint; void main(){float rim=pow(1.0-max(dot(normalize(vNormal),normalize(vView)),0.0),3.2);float glow=smoothstep(.12,.92,rim);gl_FragColor=vec4(uTint,glow*.42);}"
      });
      const shell = new THREE.Mesh(new THREE.SphereGeometry(planet.geometry.parameters.radius*scale,compact?24:40,compact?18:30),material);
      shell.position.copy(planet.position);
      universe.add(shell);
      return shell;
    };
    const atmosphereA=makeAtmosphere(planetA,0x9e83ff,1.085);
    const atmosphereB=makeAtmosphere(planetB,0x69c8df,1.075);
    const selectableObjects = [planetA, planetB, moon, galaxy, eventHorizon];
    planetA.userData.universeName = "Violet planet";
    planetB.userData.universeName = "Ocean planet";
    moon.userData.universeName = "Moon";
    galaxy.userData.universeName = "Spiral galaxy";

    // Dense, multi-scale stars with individual colour, size and subtle twinkle.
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
        vertexShader:"attribute float aSize; varying vec3 vColor; varying float vTwinkle; uniform float uTime; uniform float uPixelRatio; void main(){vColor=color;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uPixelRatio*(180.0/max(1.0,-mv.z)),1.0,7.0);vTwinkle=.58+.42*sin(uTime*1.4+position.x*3.7+position.y*5.1);}",
        fragmentShader:"varying vec3 vColor; varying float vTwinkle; uniform float uOpacity; void main(){vec2 p=gl_PointCoord-.5;float d=length(p);float core=1.0-smoothstep(.015,.19,d);float rayX=1.0-smoothstep(.0,.055,abs(p.x))*smoothstep(.0,.46,abs(p.y));float rayY=1.0-smoothstep(.0,.055,abs(p.y))*smoothstep(.0,.46,abs(p.x));float sparkle=max(core,max(rayX,rayY)*.28);gl_FragColor=vec4(vColor,sparkle*uOpacity*(.62+.38*vTwinkle));}"
      });
      const points=new THREE.Points(geometry,material); universe.add(points); starLayers.push({points,material,depth});
    };
    addStarLayer(compact?1050:2300,-9,58,compact?1.5:1.8,.92);
    addStarLayer(compact?650:1450,-25,76,compact?1.1:1.35,.72);
    addStarLayer(compact?300:750,-48,100,compact?.9:1.1,.52);

    // Fine interstellar dust: sub-pixel motes with varied temperature and depth,
    // kept separate from stars so the background reads as a medium, not confetti.
    const dustCount = compact ? 1250 : 3400;
    const dustPositions = new Float32Array(dustCount*3);
    const dustColors = new Float32Array(dustCount*3);
    const dustSizes = new Float32Array(dustCount);
    const dustPalette = [new THREE.Color(0x8f83b9),new THREE.Color(0x879db8),new THREE.Color(0xb8a1c9),new THREE.Color(0x8babb2)];
    for(let i=0;i<dustCount;i++){
      const seed=i+31;
      const random=(n)=>{const v=Math.sin(seed*(n*73.19+11.7))*43758.5453;return v-Math.floor(v);};
      dustPositions[i*3]=(random(1)-.5)*74;
      dustPositions[i*3+1]=(random(2)-.5)*43;
      dustPositions[i*3+2]=-8-random(3)*66;
      const color=dustPalette[Math.floor(random(4)*dustPalette.length)];
      dustColors.set([color.r,color.g,color.b],i*3);
      dustSizes[i]=.35+random(5)*.8;
    }
    const dustGeometry=new THREE.BufferGeometry();
    dustGeometry.setAttribute("position",new THREE.BufferAttribute(dustPositions,3));
    dustGeometry.setAttribute("color",new THREE.BufferAttribute(dustColors,3));
    dustGeometry.setAttribute("aSize",new THREE.BufferAttribute(dustSizes,1));
    const dustMaterial=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,vertexColors:true,
      uniforms:{uTime:{value:0},uPixelRatio:{value:renderer.getPixelRatio()}},
      vertexShader:"attribute float aSize;varying vec3 vColor;varying float vPulse;uniform float uTime;uniform float uPixelRatio;void main(){vColor=color;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uPixelRatio*(120.0/max(1.0,-mv.z)),.45,2.2);vPulse=.72+.28*sin(uTime*.36+position.x*2.1+position.y*3.3);}",
      fragmentShader:"varying vec3 vColor;varying float vPulse;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);float alpha=(1.0-smoothstep(.08,.48,d))*.23*vPulse;gl_FragColor=vec4(vColor,alpha);}"
    });
    const interstellarDust=new THREE.Points(dustGeometry,dustMaterial);
    universe.add(interstellarDust);

    // Compact star clusters create visible constellations and depth cues.
    const clusterPositions=[];
    for(let c=0;c<5;c++){const cx=(c-2)*5.1,cy=Math.sin(c*2.1)*3.2,cz=-18-c*5;for(let i=0;i<95;i++){const a=i*2.39996,r=Math.sqrt(i/95)*(1.1+(c%2)*.5);clusterPositions.push(cx+Math.cos(a)*r,cy+Math.sin(a)*r*.7,cz+(i%7)*.09);}}
    const clusterGeometry=new THREE.BufferGeometry(); clusterGeometry.setAttribute("position",new THREE.Float32BufferAttribute(clusterPositions,3));
    const clusters=new THREE.Points(clusterGeometry,new THREE.PointsMaterial({color:0xd9c7ff,size:compact?.035:.045,transparent:true,opacity:.58,depthWrite:false}));
    universe.add(clusters);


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

    // Real mission vignettes live in the Core Assistant universe scene only.
    // Their positions are explanatory, not live spacecraft ephemerides.
    const missionLayer = buildRealMissionLayer({ scene, universe, planetA, planetB, moon, blackHole, cosmicWeb, compact });
    selectableObjects.push(...missionLayer.selectables);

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
    const shell = host.closest(".shell");
    const authShell = host.closest(".auth-shell");
    const isBackgroundTarget = (target) => target === shell || target === authShell || target?.classList?.contains("space-background") || Boolean(target?.closest?.(".main-panel"));
    const onPointerDown = (event) => {
      if (!isBackgroundTarget(event.target) || event.target?.closest?.("button,a,input,textarea,select,[contenteditable=true]")) return;
      const rect = host.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return;
      pointerNdc.set(((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1);
      raycaster.setFromCamera(pointerNdc, camera);
      const hit = raycaster.intersectObjects(selectableObjects, false)[0];
      if (hit) {
        const worldPosition = hit.object.getWorldPosition(new THREE.Vector3());
        cameraTargetGoal.copy(worldPosition);
        window.dispatchEvent(new CustomEvent("aahana-universe-selection", { detail: hit.object.userData.universeName || "Celestial object" }));
        window.dispatchEvent(new CustomEvent("aahana-universe-selection-detail", { detail: {
          id: hit.object.userData.universeId || "",
          name: hit.object.userData.universeName || "Celestial object",
          fact: hit.object.userData.universeFact || "",
        } }));
        dragging = false;
        return;
      }
      window.dispatchEvent(new CustomEvent("aahana-universe-selection", { detail: "" }));
      window.dispatchEvent(new CustomEvent("aahana-universe-selection-detail", { detail: null }));
      dragging = true;
      dragX = event.clientX;
      dragY = event.clientY;
      if (event.pointerType === "touch") event.preventDefault();
    };
    const onPointerMove = (event) => {
      if (dragging) {
        const dx = event.clientX - dragX;
        const dy = event.clientY - dragY;
        dragX = event.clientX;
        dragY = event.clientY;
        cameraYaw -= dx * 0.004;
        cameraPitch = THREE.MathUtils.clamp(cameraPitch + dy * 0.003, -0.7, 0.7);
        if (event.cancelable) event.preventDefault();
        return;
      }
      const rect = host.getBoundingClientRect();
      pointer.tx = ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 0.42;
      pointer.ty = ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 0.16;
    };
    const onPointerUp = () => { dragging = false; };
    // Preserve normal document scrolling; use the conventional Ctrl/trackpad-pinch gesture to zoom.
    const onWheel = (event) => {
      if (!event.ctrlKey || event.target?.closest?.("input,textarea,select,[contenteditable=true]")) return;
      cameraDistance = THREE.MathUtils.clamp(cameraDistance + Math.sign(event.deltaY) * 1.4, 9, 32);
      if (event.cancelable) event.preventDefault();
    };
    window.addEventListener("pointerdown", onPointerDown, { capture: true, passive: false });
    window.addEventListener("pointermove", onPointerMove, { capture: true, passive: false });
    window.addEventListener("pointerup", onPointerUp, true);
    window.addEventListener("pointercancel", onPointerUp, true);
    window.addEventListener("wheel", onWheel, { capture: true, passive: false });
    const onUniverseControl = (event) => {
      if (event.detail === "reset") {
        cameraYaw = 0; cameraPitch = 0; cameraDistance = 20; cameraTargetGoal.set(0, 1.3, -5.5);
        window.dispatchEvent(new CustomEvent("aahana-universe-selection", { detail: "" }));
      } else if (event.detail === "zoomIn") cameraDistance = Math.max(9, cameraDistance - 2);
      else if (event.detail === "zoomOut") cameraDistance = Math.min(32, cameraDistance + 2);
    };
    window.addEventListener("aahana-universe-control", onUniverseControl);
    let frame = 0;
    let last = 0;
    let disposed = false;
    const onVisibilityChange = () => {
      if (document.hidden) {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
      } else if (!disposed && !frame) {
        last = 0;
        frame = requestAnimationFrame(draw);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1 : 1.35));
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
      if (disposed || document.hidden) return;
      frame = requestAnimationFrame(draw);
      if (time - last < renderProfile().frameIntervalMs) return;
      last = time;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      missionLayer.update(delta, reducedMotion);
      pointer.x += (pointer.tx - pointer.x) * 0.035;
      pointer.y += (pointer.ty - pointer.y) * 0.035;
      cameraTarget.lerp(cameraTargetGoal, 0.045);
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
        galaxyMaterial.uniforms.uTime.value = elapsed;
        starLayers.forEach(({material, depth}) => { material.uniforms.uTime.value = elapsed + Math.abs(depth) * 0.04; });
        planetA.rotation.y = elapsed * 0.025;
        planetB.rotation.y = -elapsed * 0.018;
        atmosphereA.rotation.y = elapsed * 0.025;
        atmosphereB.rotation.y = -elapsed * 0.018;
        planetRing.rotation.z = -0.32 + Math.sin(elapsed * 0.08) * 0.025;
        clusters.rotation.y = Math.sin(elapsed * 0.06) * 0.025;
        cosmicWeb.rotation.y = Math.sin(elapsed * 0.018) * 0.012;
        asteroidBelt.rotation.y = elapsed * 0.018;
        dustMaterial.uniforms.uTime.value = elapsed;
        diskMaterial.uniforms.uTime.value = elapsed;
        photonRing.rotation.z = elapsed * 0.012;
        accretionDisk.rotation.z = -.16 + Math.sin(elapsed * .09) * .012;
        comet.position.set(-7.5 + Math.sin(elapsed * .055) * 2.6,5.4 + Math.cos(elapsed * .07) * .8,-23 - (Math.sin(elapsed * .055) + 1) * 1.8);
        comet.rotation.z = Math.sin(elapsed * .055) * .13;
      }
      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(draw);
    const fallbackRoot = host.closest(".space-background");
    const onContextLost = (event) => {
      event.preventDefault();
      host.dataset.universeFallback = "true";
      authUniverse?.classList.remove("universe-webgl-active");
      fallbackRoot?.classList.add("universe-webgl-fallback");
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };
    const onContextRestored = () => {
      delete host.dataset.universeFallback;
      authUniverse?.classList.add("universe-webgl-active");
      fallbackRoot?.classList.remove("universe-webgl-fallback");
      resize();
      if (!disposed && !document.hidden && !frame) {
        last = 0;
        frame = requestAnimationFrame(draw);
      }
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost, false);
    renderer.domElement.addEventListener("webglcontextrestored", onContextRestored, false);

    return () => {
      disposed = true;
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost, false);
      renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored, false);
      authUniverse?.classList.remove("universe-webgl-active");
      fallbackRoot?.classList.remove("universe-webgl-fallback");
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motionQuery?.removeEventListener?.("change", onMotionChange);
      compactQuery?.removeEventListener?.("change", onCompactChange);
      observer.disconnect();
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("pointermove", onPointerMove, true);
      window.removeEventListener("pointerup", onPointerUp, true);
      window.removeEventListener("pointercancel", onPointerUp, true);
      window.removeEventListener("wheel", onWheel, true);
      window.removeEventListener("aahana-universe-control", onUniverseControl);
      missionLayer.dispose();
      scene.traverse((object) => {
        object.geometry?.dispose?.();
        const materials = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
        materials.forEach((material) => {
          const textures = new Set();
          Object.values(material).forEach((value) => { if (value?.isTexture) textures.add(value); });
          textures.forEach((texture) => texture.dispose());
          material.dispose();
        });
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <>
      <div ref={hostRef} className="aahana-universe-environment" aria-hidden="true" />
      {overlayRoot ? createPortal(
      <section className="aahana-universe-controls aahana-universe-controls--assistant" aria-label="Universe exploration controls">
        <div className="aahana-universe-controls__topline">
          <span className="aahana-universe-controls__eyebrow">AAHANA · COSMIC FIELD GUIDE</span>
          <span className="aahana-universe-controls__hint">Select a landmark in the universe</span>
        </div>
        <div className="aahana-universe-controls__layers">
          <button type="button" aria-pressed={darkMatterEnabled} onClick={() => setLayer("darkMatter", !darkMatterEnabled)}>
            {darkMatterEnabled ? "Dark matter · ON" : "Dark matter"}
          </button>
          <button type="button" aria-pressed={darkEnergyEnabled} onClick={() => setLayer("darkEnergy", !darkEnergyEnabled)}>
            {darkEnergyEnabled ? "Dark energy · ON" : "Dark energy"}
          </button>
        </div>
        <div className="aahana-universe-controls__budget" aria-label="Estimated composition of the universe">
          <div className="aahana-universe-controls__budget-title">The cosmic budget <span>approximate</span></div>
          <div className="aahana-universe-controls__budget-bar" aria-hidden="true">
            <i className="aahana-budget-normal" /><i className="aahana-budget-dark-matter" /><i className="aahana-budget-dark-energy" />
          </div>
          <div className="aahana-universe-controls__budget-items">
            {COSMIC_BUDGET.map((item) => (
              <div className="aahana-universe-controls__budget-item" key={item.id}>
                <span><i className={`aahana-budget-dot aahana-budget-dot--${item.id}`} />{item.label}</span>
                <strong>{item.pct}%</strong>
              </div>
            ))}
          </div>
        </div>
        {selectedFact ? (
          <div className="aahana-universe-controls__fact" role="status" aria-live="polite">
            <div className="aahana-universe-controls__fact-heading">
              <span>FIELD NOTE</span>
              <button type="button" className="aahana-universe-controls__close" onClick={() => {
                setSelectedFact(null);
                window.dispatchEvent(new CustomEvent("aahana-universe-selection", { detail: "" }));
                window.dispatchEvent(new CustomEvent("aahana-universe-selection-detail", { detail: null }));
              }} aria-label="Close field note">×</button>
            </div>
            <strong>{selectedFact.name}</strong>
            <p>{selectedFact.fact || "Explore this celestial object to learn more."}</p>
          </div>
        ) : (
          <p className="aahana-universe-controls__empty">Tap a spacecraft, planet, asteroid or black hole to open its science note.</p>
        )}
      </section>, overlayRoot) : null}
    </>
  );
}
