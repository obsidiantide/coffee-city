import * as THREE from 'three';

// Shared by everything that stands in the city: hour of the day, the coffee wave, the lamp-light map.
export const U = {
  uNight: { value: 0 }, uGrow: { value: 1 }, uMap: { value: null }, uTime: { value: 0 },
  uWave: { value: new THREE.Vector4(0, 0, -99, 0) }, // centre x, z, radius of the front, height
  uWarm: { value: new THREE.Color('#ffb057') },
};

const vertexHead = /* glsl */`
attribute vec4 _paint; attribute vec4 _fx;
varying vec4 vPaint; varying vec4 vFx; varying vec3 vTint; varying vec3 vWorld; varying vec3 vLocal;
uniform float uGrow; uniform vec4 uWave;
`;
// a building comes up with a little overshoot, and hops when the wave passes under it
const grow = /* glsl */`
#ifdef CITY_LIVE
  vec3 pivot = vec3(0.);
  #ifdef USE_BATCHING
    pivot = (modelMatrix * batchingMatrix * vec4(0., 0., 0., 1.)).xyz;
  #elif defined(USE_INSTANCING)
    pivot = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
  #else
    pivot = (modelMatrix * vec4(0., 0., 0., 1.)).xyz;
  #endif
  if (uGrow < 1.) {
    float seed = fract(sin(dot(pivot.xz, vec2(12.98, 78.23))) * 43758.5);
    float k = clamp((uGrow * 1.75 - length(pivot.xz) / 47. * .6 - seed * .15) , 0., 1.);
    float b = k < .001 ? 0. : 1. + (k - 1.) * (k - 1.) * (2.2 * (k - 1.) + 1.2);
    transformed *= vec3(sqrt(max(b, 0.)), max(b, 0.), sqrt(max(b, 0.)));
  }
  float front = distance(pivot.xz, uWave.xy) - uWave.z;
  float hop = uWave.w * exp(-front * front / 9.);
  transformed.y *= 1. + hop * .3; transformed.y += hop * .9;
#endif
`;
const vary = /* glsl */`
  vPaint = vec4(pow(_paint.rgb, vec3(2.2)), _paint.a); vFx = _fx; vTint = vec3(1.); vLocal = position;
  #if defined(USE_BATCHING_COLOR) || defined(USE_INSTANCING_COLOR)
    vTint = vColor.rgb;
  #endif
  vec4 wp = vec4(transformed, 1.);
  #ifdef USE_BATCHING
    wp = batchingMatrix * wp;
  #endif
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
  #endif
  vWorld = (modelMatrix * wp).xyz;
`;
const fragmentHead = /* glsl */`
varying vec4 vPaint; varying vec4 vFx; varying vec3 vTint; varying vec3 vWorld; varying vec3 vLocal;
uniform float uNight; uniform sampler2D uMap; uniform vec3 uWarm;
`;

export function cityMaterial({ live = true, cafe = false, cup = false, ...opts } = {}) {
  const mat = new THREE.MeshStandardMaterial({ envMapIntensity: 1, ...opts });
  if (live) mat.defines.CITY_LIVE = '';
  if (cafe) mat.defines.CAFE = '';
  if (cup) mat.defines.CUP = '';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + vertexHead).replace('#include <project_vertex>', grow + '#include <project_vertex>' + vary);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + fragmentHead)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vPaint.rgb * mix(vec3(1.), vTint, vFx.x);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFx.w;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFx.z;')
      .replace('#include <emissivemap_fragment>', /* glsl */`
        float pane = floor(vFx.y * 255. + .5);
        float lit = vFx.y < .06 ? 0. : smoothstep(1. - vFx.y, 1.14 - vFx.y, uNight * 1.15);
        totalEmissiveRadiance += mix(vec3(1., .4, .09), vec3(1., .55, .2), fract(pane * .137)) * lit * (.42 + .42 * fract(pane * .271));
        #ifdef CAFE
          float room = smoothstep(2.75, 2.2, vLocal.z) * smoothstep(-2.6, -2.2, vLocal.z) * step(vLocal.y, 4.25) * step(abs(vLocal.x), 4.1);
          totalEmissiveRadiance += vPaint.rgb * vec3(1., .72, .42) * room * (.25 + uNight * .95) * vPaint.a;
        #endif
        #ifdef CUP
          if (length(vWorld.xz) < 54.6) totalEmissiveRadiance += vPaint.rgb * vec3(1., .5, .2) * uNight * .34 * exp(-max(vWorld.y, 0.) * .3);
        #endif
        vec2 mapUv = vWorld.xz / 104. + .5;
        float pool = texture2D(uMap, mapUv).g;
        totalEmissiveRadiance += diffuseColor.rgb * uWarm * pool * uNight * 2.1 * exp(-max(vWorld.y - .8, 0.) * .32);
      `)
      .replace('#include <aomap_fragment>', /* glsl */`
        float ao = vPaint.a * mix(1., .72, exp(-max(vWorld.y - .8, 0.) * 1.1));
        reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao; reflectedLight.directDiffuse *= mix(1., ao, .45);
        #ifdef CUP
          reflectedLight.indirectDiffuse *= 1. - .6 * uNight; reflectedLight.directDiffuse *= 1. - .6 * uNight; reflectedLight.indirectSpecular *= 1. - .5 * uNight;
        #endif
      `);
  };
  mat.customProgramCacheKey = () => `city${live ? 1 : 0}${cafe ? 1 : 0}${cup ? 1 : 0}`;
  return mat;
}

// The same movement for the shadow pass
export function cityDepth() {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  mat.defines = { CITY_LIVE: '' };
  mat.onBeforeCompile = (s) => {
    s.uniforms.uGrow = U.uGrow; s.uniforms.uWave = { value: new THREE.Vector4(0, 0, -99, 0) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uGrow; uniform vec4 uWave;').replace('#include <project_vertex>', grow + '#include <project_vertex>');
  };
  return mat;
}
