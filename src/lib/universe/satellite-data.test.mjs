import test from "node:test";
import assert from "node:assert/strict";
import { EARTH_MOON_GM_RATIO, MOON_MEAN_ELEMENTS, getMoonMeanPosition, PLANETARY_SATELLITE_MEAN_ELEMENTS, getPlanetarySatellitePosition } from "./satellite-data.mjs";

test("JPL gravitational parameters define the Earth-Moon barycentre mass ratio",()=>{
  assert.ok(Math.abs(EARTH_MOON_GM_RATIO-(4902.800/398600.436))<1e-15);
});

test("Moon mean elements match JPL's J2000 ecliptic table",()=>{
  assert.equal(MOON_MEAN_ELEMENTS.semiMajorAxisKm,384400);
  assert.equal(MOON_MEAN_ELEMENTS.eccentricity,.0554);
  assert.equal(MOON_MEAN_ELEMENTS.orbitalPeriodDays,27.322);
  assert.equal(MOON_MEAN_ELEMENTS.meanRadiusKm,1737.4);
  assert.equal(MOON_MEAN_ELEMENTS.referenceFrame,"ecliptic");
});

test("Moon mean-orbit positions remain inside the fitted ellipse bounds",()=>{
  for(const days of [0,6.8,13.6,20.4,27.322]){
    const p=getMoonMeanPosition(2451545.0,days);
    const radius=Math.hypot(p.x,p.y,p.z);
    assert.ok([p.x,p.y,p.z].every(Number.isFinite));
    assert.ok(radius>=384400*(1-.0554)-1e-5);
    assert.ok(radius<=384400*(1+.0554)+1e-5);
  }
});

test("Moon moves and closes after one tabulated sidereal period",()=>{
  const start=getMoonMeanPosition(2451545.0);
  const after=getMoonMeanPosition(2451545.0,27.322);
  const moved=getMoonMeanPosition(2451545.0,5);
  assert.ok(Math.hypot(start.x-moved.x,start.y-moved.y,start.z-moved.z)>100000);
  assert.ok(Math.hypot(start.x-after.x,start.y-after.y,start.z-after.z)<1e-6);
});

test("Moon mean model rejects invalid dates",()=>{
  assert.throws(()=>getMoonMeanPosition(Number.NaN),TypeError);
});

test("JPL major satellite dataset covers the selected real planetary systems",()=>{
  const names=PLANETARY_SATELLITE_MEAN_ELEMENTS.map((entry)=>entry.name);
  for(const name of ["Phobos","Deimos","Io","Europa","Ganymede","Callisto","Amalthea","Thebe","Adrastea","Metis","Mimas","Enceladus","Tethys","Dione","Rhea","Janus","Epimetheus","Prometheus","Pandora","Pan","Titan","Naiad","Thalassa","Despina","Galatea","Larissa","Proteus","Hippocamp","Miranda","Ariel","Umbriel","Titania","Oberon","Triton"]) assert.ok(names.includes(name));
  assert.equal(PLANETARY_SATELLITE_MEAN_ELEMENTS.find((entry)=>entry.name==="Triton").frame,"equatorial");
  assert.ok(PLANETARY_SATELLITE_MEAN_ELEMENTS.filter((entry)=>entry.parent==="Jupiter").length>=4);
});

test("JPL satellite positions are finite and move through their fitted ellipses",()=>{
  for(const satellite of PLANETARY_SATELLITE_MEAN_ELEMENTS){
    const start=getPlanetarySatellitePosition(satellite.name,2451545.0);
    const moved=getPlanetarySatellitePosition(satellite.name,2451545.0,satellite.period*.23);
    assert.ok([start.x,start.y,start.z,moved.x,moved.y,moved.z].every(Number.isFinite),satellite.name);
    assert.ok(Math.hypot(start.x-moved.x,start.y-moved.y,start.z-moved.z)>0,satellite.name);
  }
});

test("JPL satellite mean-orbit model rejects invalid and unknown inputs",()=>{
  assert.throws(()=>getPlanetarySatellitePosition("Io",Number.NaN),TypeError);
  assert.throws(()=>getPlanetarySatellitePosition("Unknown",2451545),RangeError);
});

test("each selected JPL satellite mean orbit closes after its tabulated period",()=>{
  for(const satellite of PLANETARY_SATELLITE_MEAN_ELEMENTS){
    const start=getPlanetarySatellitePosition(satellite.name,2451545.0);
    const after=getPlanetarySatellitePosition(satellite.name,2451545.0,satellite.period);
    assert.ok(Math.hypot(start.x-after.x,start.y-after.y,start.z-after.z)<1e-6,satellite.name);
  }
});

test("satellite physical radii use JPL values and identify estimated values",()=>{
  const byName=Object.fromEntries(PLANETARY_SATELLITE_MEAN_ELEMENTS.map((entry)=>[entry.name,entry]));
  assert.equal(byName.Phobos.radius,11.08);
  assert.equal(byName.Io.radius,1821.49);
  assert.equal(byName.Titan.radius,2574.76);
  assert.equal(byName.Triton.radius,1352.6);
  assert.equal(byName.Amalthea.radius,83.5);
  assert.equal(byName.Naiad.radius,29);
  assert.equal(byName.Pan.radius,14);
  assert.equal(byName.Proteus.radius,208);
  assert.equal(byName.Hippocamp.radiusQuality,"estimated");
});
