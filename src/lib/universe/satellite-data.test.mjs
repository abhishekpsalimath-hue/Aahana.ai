import test from "node:test";
import assert from "node:assert/strict";
import { EARTH_MOON_GM_RATIO, MOON_MEAN_ELEMENTS, getMoonMeanPosition } from "./satellite-data.mjs";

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
