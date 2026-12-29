// Paints the whole scene, back to front:
// sky, clouds, beam, sea, boat (desktop), lighthouse, headland, boat (phone).
// All positions are CSS pixels from the top left of the scene.

export const SCENE = /* glsl */ `#version 300 es
precision highp float;
out vec4 outColor;

uniform vec2 uSize;        // scene size
uniform float uDensity;    // device pixels per CSS pixel
uniform float uTime;       // seconds
uniform sampler2D tCloudBank, tCloudA, tCloudB, tLand, tWind, tTower, tStern, tBow;
uniform vec4 uLand, uTower, uStern, uBow;   // x, y, width, height
uniform vec3 uSternMove, uBowMove;          // drift x, drift y, tilt in radians
uniform vec4 uDrops[6];    // ripples from the cursor: x, y, age
uniform vec2 uLamp, uAim, uSun;
uniform float uHorizon, uBeam, uPhone;

const vec3 LIGHT = vec3(1., .985, .945);

// ---------- helpers ----------
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = .5, s = 0.;
  for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= .5; }
  return s;
}
vec4 over(vec4 below, vec4 above) { return above + below * (1. - above.a); }

// Reads a picture at the sharpness that suits its size on screen.
vec4 sampleAt(sampler2D t, vec2 q, float shownWidth) {
  return textureLod(t, q, max(0., log2(float(textureSize(t, 0).x) / (shownWidth * uDensity)) - .15));
}
vec4 picture(sampler2D t, vec2 q, float shownWidth) {
  vec2 inside = step(vec2(0.), q) * step(q, vec2(1.));
  return inside.x * inside.y > 0. ? sampleAt(t, q, shownWidth) : vec4(0.);
}

// ---------- sky ----------
float beam(vec2 P, float spread) {
  vec2 d = P - uLamp;
  return smoothstep(spread, 0., acos(clamp(dot(d / (length(d) + .001), normalize(uAim - uLamp)), -1., 1.)));
}
vec3 sky(float v) {
  return v < .55
    ? mix(vec3(.972, .822, .820), vec3(.992, .880, .848), smoothstep(0., .55, v))
    : mix(vec3(.992, .880, .848), vec3(1., .945, .900), smoothstep(.55, 1., v));
}
vec4 cloud(sampler2D t, vec2 P, vec4 box, float strength, float flip) {
  vec2 q = (P - box.xy) / box.zw;
  if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return vec4(0.);
  if (flip > .5) q.x = 1. - q.x;
  vec2 stir = vec2(noise(q * vec2(9., 5.) + uTime * .07), noise(q * vec2(9., 5.) - uTime * .06 + 9.)) - .5;
  q += stir * vec2(.010, .030) * smoothstep(1., .6, q.y);
  vec4 c = sampleAt(t, q, box.z);
  float grey = dot(c.rgb, vec3(.4, .4, .2)) / max(c.a, .01);
  c.rgb = mix(vec3(.945, .775, .765), vec3(1., .968, .930), smoothstep(.60, .93, grey)) * c.a * .72 + c.rgb * .28;
  return c * strength;
}

// ---------- water ----------
// Slow swells folded into each other, seen lying down towards the horizon.
float swell(vec2 p) {
  vec2 w = p + vec2(noise(p * .7 + uTime * .10), noise(p * .7 + vec2(7., -uTime * .09))) * .9;
  return noise(w * vec2(1.3, 2.6) + vec2(uTime * .16, -uTime * .22)) * .60
       + noise(w * vec2(2.9, 5.4) + vec2(-uTime * .28, uTime * .30)) * .28
       + noise(w * vec2(6., 11.) + vec2(uTime * .45, uTime * .50)) * .12;
}
// Rings that spread from each half of the boat.
float ring(vec2 P, vec2 centre, float unit, float start) {
  float d = length((P - centre) * vec2(1., 2.9)) / unit;
  return sin(d * 78. - uTime * 2.3) * exp(-max(d - start, 0.) * 13.) * smoothstep(start * .55, start, d);
}

// ---------- boat ----------
// Where the water meets each half, along its side and across the open break.
// Traced from the two pictures: change these if the boat pictures change.
float sternWaterline(float x) {
  return x < .115 ? mix(.620, .680, x / .115)
       : x < .400 ? mix(.680, .800, (x - .115) / .285)
       : x < .730 ? mix(.800, .885, (x - .400) / .330)
       : x < .900 ? mix(.885, .900, (x - .730) / .170)
       : mix(.900, .620, (x - .900) / .100);
}
float bowWaterline(float x) {
  return x < .088 ? mix(.620, .780, x / .088)
       : x < .160 ? mix(.780, .905, (x - .088) / .072)
       : x < .364 ? mix(.905, .840, (x - .160) / .204)
       : x < .614 ? mix(.840, .740, (x - .364) / .250)
       : x < .750 ? mix(.740, .660, (x - .614) / .136)
       : mix(.660, .430, (x - .750) / .250);
}
// One half, drifted and tilted around a point near its waterline.
vec4 boatHalf(sampler2D t, vec2 P, vec4 box, vec3 move) {
  vec2 pivot = box.xy + box.zw * vec2(.5, .75), d = P - pivot - move.xy;
  float s = sin(move.z), c = cos(move.z);
  d = vec2(c * d.x + s * d.y, -s * d.x + c * d.y);
  return picture(t, (d + pivot - box.xy) / box.zw, box.z);
}
vec3 floatHalf(vec3 col, sampler2D t, vec2 P, vec4 box, vec3 move, bool bow, float wave) {
  vec2 k = (P - box.xy) / box.zw;
  if (k.x < -.15 || k.x > 1.15 || k.y < -.2 || k.y > 2.) return col;

  float x = clamp(k.x, 0., 1.);
  float line = (bow ? bowWaterline(x) : sternWaterline(x)) + wave * .016 + sin(P.x * .09 + uTime * 1.5) * .004;
  float depth = k.y - line;
  vec4 hull = boatHalf(t, P, box, move);
  hull.rgb = mix(hull.rgb * 1.03, vec3(1., .90, .86) * hull.a, .05);

  if (depth > 0.) {
    // under the waterline: the reflection stretched by the swell, then the hull seen through the surface
    vec2 mirrored = vec2(P.x + wave * box.z * (.010 + depth * .060), box.y + (line - depth * .92) * box.w + wave * box.w * .05);
    vec4 r = boatHalf(t, mirrored, box, move);
    col = mix(col, r.rgb / max(r.a, .001) * vec3(.93, .84, .84) + vec3(.06, .05, .05), r.a * .56 * exp(-depth * 1.9));
    col *= 1. - .20 * exp(-depth * 16.) * smoothstep(-.02, .06, k.x) * smoothstep(1.02, .94, k.x);
    col = mix(col, hull.rgb / max(hull.a, .001) * vec3(.88, .74, .74), hull.a * .42 * exp(-depth * 11.));
  } else {
    hull.rgb *= 1. - .26 * exp(depth * 34.);
    col = over(vec4(col, 1.), hull).rgb;
  }

  // the bright line where the water laps at the hull
  float lap = smoothstep(.016, .004, abs(depth + .003)) * max(hull.a, boatHalf(t, P - vec2(0., box.w * .02), box, move).a);
  return mix(col, vec3(1., .955, .925), lap * (.45 + .45 * smoothstep(-.4, .6, wave)));
}

void main() {
  vec2 P = vec2(gl_FragCoord.x, uSize.y * uDensity - gl_FragCoord.y) / uDensity;
  float unit = min(uSize.x, uSize.y * 1.6), v = P.y / uHorizon, W = uSize.x;

  // sky, the rising sun, clouds
  vec3 col = sky(clamp(v, 0., 1.));
  col = mix(col, vec3(1., .955, .875), exp(-length(P - uSun) / (unit * .13)) * .95);
  float bank = max(W * 1.12, unit * 1.12), x;
  x = mod(uTime * W * .0022 + W * .62, bank * 1.5) - bank * .75;
  for (int i = -1; i < 2; i++)
    col = over(vec4(col, 1.), cloud(tCloudBank, P, vec4(x + float(i) * bank * .75, uHorizon - bank * .115, bank * .70, bank * .120), .42, 1.)).rgb;
  x = mod(uTime * W * .0040 + W * .02, bank * 1.04);
  for (int i = -1; i < 2; i++)
    col = over(vec4(col, 1.), cloud(tCloudBank, P, vec4(x + float(i) * bank * 1.04 - bank * .08, uHorizon - bank * .196, bank, bank * .2236), .92, 0.)).rgb;
  if (uPhone < .5) {
    float a = unit * .26, b = unit * .14;
    col = over(vec4(col, 1.), cloud(tCloudA, P, vec4(mod(uTime * W * .0062 + W * .50, W + a * 2.) - a, uHorizon * .20, a, a * .256), .85, 0.)).rgb;
    col = over(vec4(col, 1.), cloud(tCloudB, P, vec4(mod(uTime * W * .0078 + W * .98, W + b * 2.) - b, uHorizon * .40, b, b * .52), .80, 0.)).rgb;
  }

  // the beam, and the fainter one behind it
  float lampDistance = length(P - uLamp), fade = exp(-lampDistance / ((uSize.x + uSize.y) * .40));
  float front = beam(P, .115) * .50 + beam(P, .05) * .50;
  float back = beam(uLamp * 2. - P, .14) * exp(-lampDistance / (unit * .16)) * .45;
  float dust = .86 + .28 * fbm(P / unit * 7. + vec2(-uTime * .05, uTime * .02));
  col = mix(col, LIGHT, clamp((front * fade * .98 * dust + back) * uBeam, 0., .92));

  // the sea
  vec2 q = (P - uLand.xy) / uLand.zw;
  float wave = 0.;
  if (P.y > uHorizon) {
    float row = (P.y - uHorizon) / unit, near = clamp((P.y - uHorizon) / (uSize.y - uHorizon), 0., 1.);
    float z = 1. / (row / (1. + row * 1.5) + .055), calm = smoothstep(.0, .055, row), e = .10;
    vec2 w = vec2((P.x - W * .5) / unit * z, z * 1.6);
    float h = swell(w);
    vec2 slope = vec2(swell(w + vec2(e, 0.)) - h, swell(w + vec2(0., e)) - h) / e;
    wave = (slope.y * 1.05 + slope.x * .45) * calm;
    wave += ring(P, uStern.xy + uStern.zw * vec2(.48, .80) + uSternMove.xy, unit, uStern.z / unit * .46) * .55;
    wave += ring(P, uBow.xy + uBow.zw * vec2(.50, .78) + uBowMove.xy, unit, uBow.z / unit * .46) * .55;
    for (int i = 0; i < 6; i++) {
      vec4 drop = uDrops[i];
      if (drop.z > 0. && drop.z < 2.6) {
        float d = length((P - drop.xy) * vec2(1., 2.9)) / unit, radius = drop.z * .085;
        wave += sin((d - radius) * 150.) * exp(-pow((d - radius) * 34., 2.)) * exp(-drop.z * 1.5) * 1.5;
      }
    }

    float tone = smoothstep(-1.05, 1.05, wave);
    vec3 shade = mix(vec3(.962, .815, .795), vec3(.868, .690, .708), pow(near, .8));
    vec3 light = mix(vec3(1., .940, .902), vec3(.992, .895, .868), near);
    vec3 sea = mix(shade, light, tone);
    sea = mix(sea, vec3(1., .972, .945), smoothstep(.74, .96, tone) * (.55 + .25 * near));
    sea = mix(sea, vec3(.800, .610, .640), smoothstep(.22, .02, tone) * .34 * near);

    float sunPath = exp(-pow((P.x - uSun.x + wave * unit * .012) / (unit * (.030 + row * .40)), 2.));
    sea = mix(sea, vec3(1., .985, .93), clamp(sunPath * (.20 + smoothstep(.45, .85, tone) * .75), 0., 1.) * (1. - near * .5));
    float beamPath = exp(-pow((P.x - uAim.x + wave * unit * .012) / (unit * (.05 + row * .4)), 2.)) * uBeam;
    sea = mix(sea, LIGHT, beamPath * smoothstep(.45, .90, tone) * .42);
    col = mix(sky(1.), sea, smoothstep(0., 2.5, P.y - uHorizon) * .92 + .08 * step(uHorizon, P.y));

    // the shade and foam at the foot of the rocks
    if (q.x > -.05 && q.y < 1.05) {
      vec2 wobble = vec2(wave * .0035, wave * .0045), lo = vec2(.002), hi = vec2(.998), c = clamp(q, lo, hi);
      float edge = smoothstep(-.05, .02, q.x);
      float foot = textureLod(tLand, clamp(c + wobble + vec2(0., -.040), lo, hi), 5.).a * edge;
      float rim = textureLod(tLand, clamp(c + wobble * .9 + vec2(0., -.010 - .006 * sin(uTime * .9 + q.x * 24.)), lo, hi), 3.2).a * edge;
      col = mix(col, vec3(.600, .440, .430), smoothstep(.10, .85, foot) * .60 * (.75 + .35 * tone));
      col = mix(col, vec3(1., .965, .945), smoothstep(.10, .32, rim) * smoothstep(.75, .40, rim) * (.40 + .55 * tone) * .85);
    }
  }
  if (uPhone < .5) {
    col = floatHalf(col, tStern, P, uStern, uSternMove, false, wave);
    col = floatHalf(col, tBow, P, uBow, uBowMove, true, wave);
  }

  // the lighthouse, and the glow of its lamp
  vec2 t = (P - uTower.xy) / uTower.zw;
  vec4 tower = picture(tTower, t, uTower.z);
  tower.rgb = mix(tower.rgb, sky(1.) * tower.a, .05 + .10 * smoothstep(.55, 1., t.y));
  col = over(vec4(col, 1.), tower).rgb;
  col = mix(col, vec3(1., .90, .62), (exp(-lampDistance / (unit * .012)) * .80 + exp(-lampDistance / (unit * .050)) * .34) * uBeam);

  // the headland in front of its foot; the wind map says which parts are grass and flowers
  if (q.y > -.01 && q.x >= 0.) {
    vec2 f = vec2(q.x > 1. ? 2. - q.x : q.x, min(q.y, .998));
    float moves = texture(tWind, f).r;
    float wind = noise(vec2(q.x * 7. - uTime * .60, q.y * 3.)) - .45 + .28 * sin(q.x * 60. - uTime * 2.0 + q.y * 22.);
    f.x += moves * wind * .0046;
    vec4 land = sampleAt(tLand, f, uLand.z);
    float haze = .20 * (1. - smoothstep(.0, .62, q.y));
    land.rgb = mix(land.rgb * 1.05, vec3(1., .905, .865) * land.a, .05 + haze);
    land.rgb = mix(land.rgb, LIGHT * land.a, beam(P, .12) * fade * .18 * uBeam);
    col = over(vec4(col, 1.), land).rgb;
  }

  // on a phone the boat is nearer than the rocks
  if (uPhone > .5) {
    col = floatHalf(col, tBow, P, uBow, uBowMove, true, wave);
    col = floatHalf(col, tStern, P, uStern, uSternMove, false, wave);
  }

  col += (hash(gl_FragCoord.xy + fract(uTime)) - .5) * .010;   // a little grain, so the sky does not band
  outColor = vec4(col, 1.);
}`;
