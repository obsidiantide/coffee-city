import * as THREE from 'three';
import { U } from './city-material.js';

// smooth value noise, 64 cells across, prepared once instead of being computed for every pixel
function noiseTexture(cells = 64, size = 512) {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grid = Float32Array.from({ length: cells * cells }, rnd), data = new Uint8Array(size * size), step = cells / size, at = (x, y) => grid[(y % cells) * cells + (x % cells)];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = i * step, y = j * step, a = Math.floor(x), b = Math.floor(y); let u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    data[j * size + i] = 255 * ((at(a, b) * (1 - u) + at(a + 1, b) * u) * (1 - v) + (at(a, b + 1) * (1 - u) + at(a + 1, b + 1) * u) * v);
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// The coffee the city stands in: a mirror with slow swirls, foam along the quays,
// a colour that spreads from the pouring cezve, and rings where something falls in.
export function createWater(renderer, scene, R = 51.6) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 });
  const mirror = new THREE.PerspectiveCamera(), matrix = new THREE.Matrix4(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4();
  const uniforms = {
    ...U, uMirror: { value: target.texture }, uMatrix: { value: matrix }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color() },
    uFrom: { value: new THREE.Color('#4a200a') }, uTo: { value: new THREE.Color('#4a200a') }, uFoamA: { value: new THREE.Color('#c98d55') }, uFoamB: { value: new THREE.Color('#c98d55') },
    uNoise: { value: noiseTexture() }, uDrop: { value: new THREE.Vector3(0, 0, 9) }, uAmbient: { value: new THREE.Color('#fff') }, uFog: { value: new THREE.Color() }, uFogDensity: { value: .004 }, uReflect: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({ uniforms,
    vertexShader: /* glsl */`
      uniform mat4 uMatrix; varying vec4 vMirror; varying vec3 vPos; varying float vDepth;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vPos = w.xyz; vMirror = uMatrix * w; vec4 v = viewMatrix * w; vDepth = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMirror, uMap, uNoise; uniform float uTime, uNight, uFogDensity, uReflect; uniform vec4 uWave; uniform vec3 uSun, uSunColor, uFrom, uTo, uFoamA, uFoamB, uDrop, uAmbient, uFog, uWarm;
      varying vec4 vMirror; varying vec3 vPos; varying float vDepth;
      float noise(vec2 p){ return texture2D(uNoise, p / 64.).r; }
      float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.1 + 7.) * .28 + noise(p * 4.3 + 3.) * .17; }
      void main(){
        vec2 p = vPos.xz; float t = uTime * .22;
        vec3 map = texture2D(uMap, p / 104. + .5).rgb;
        float shore = (map.b - .5) * -6.;                               // units from the kerb
        shore = min(shore, 51.4 - length(p));                           // and from the wall of the cup
        vec2 warp = vec2(fbm(p * .16 + t), fbm(p * .16 - t + 9.));
        float swirl = fbm(p * .22 + warp * 2.6);
        // gentle ripples, fading with distance so they never shimmer
        float calm = 1. / (1. + vDepth * .03);
        vec2 slope = (vec2(noise(p * 1.6 + vec2(t * 3., t)), noise(p * 1.6 + vec2(4. - t * 2., 8. + t * 3.))) - .5) * .11 * calm;
        slope += (vec2(noise(p * .5 - t), noise(p * .5 + 5. + t)) - .5) * .07;
        float d = distance(p, uDrop.xy), age = uDrop.z, ring = sin((d - age * 5.) * 3.4) * exp(-pow(d - age * 5., 2.) * .18) * exp(-age * 1.3);
        slope += (p - uDrop.xy) / max(d, .2) * ring * .35;
        float front = distance(p, uWave.xy) - uWave.z + (noise(p * .7) - .5) * 1.6;
        float turned = smoothstep(.5, -.5, front), crest = exp(-front * front * .9) * uWave.w;
        slope += (p - uWave.xy) / max(1., length(p - uWave.xy)) * crest * .3;
        vec3 n = normalize(vec3(-slope.x, 1., -slope.y));
        vec3 view = normalize(cameraPosition - vPos);
        vec3 body = mix(uFrom, uTo, turned), foam = mix(uFoamA, uFoamB, turned);
        float veins = smoothstep(.035, .0, abs(swirl - .5)) * .5 + smoothstep(.52, .8, swirl) * .32;
        vec3 col = mix(body, foam, veins * .55);
        float lace = smoothstep(.62, .05, shore + (noise(p * 3.1 + t) - .5) * .55);
        col = mix(col, foam * 1.35, lace * .85);
        col = mix(col, vec3(1., .95, .84), crest * .8);
        vec3 light = uAmbient * (.55 + .45 * map.r) + uSunColor * max(dot(n, uSun), 0.) * .32;
        col *= light;
        col += foam * uWarm * map.g * uNight * .35;
        float fres = .045 + .75 * pow(1. - max(dot(n, view), 0.), 4.);
        vec2 uv = vMirror.xy / vMirror.w + slope * vec2(.55, .9);
        vec3 seen = mix(uFog, texture2D(uMirror, clamp(uv, .002, .998)).rgb, uReflect);
        col = mix(col, seen, clamp(fres * 1.25, 0., .82) * (1. - lace * .6));
        vec3 h = normalize(uSun + view); col += uSunColor * pow(max(dot(n, h), 0.), 420.) * 1.6;
        float fog = 1. - exp(-uFogDensity * uFogDensity * vDepth * vDepth);
        gl_FragColor = vec4(mix(col, uFog, fog), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(R, 96).rotateX(-Math.PI / 2), mat); scene.add(mesh);

  const eye = new THREE.Vector3(), up = new THREE.Vector3(), aim = new THREE.Vector3(), dir = new THREE.Vector3();
  function reflect(camera, hide) {
    if (camera.position.y < .1) return;
    // the camera flipped under the surface
    eye.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(dir); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    mirror.position.set(eye.x, -eye.y, eye.z); aim.set(eye.x + dir.x, -eye.y - dir.y, eye.z + dir.z); mirror.up.set(up.x, -up.y, up.z); mirror.lookAt(aim);
    mirror.near = camera.near; mirror.far = camera.far; mirror.updateMatrixWorld(); mirror.projectionMatrix.copy(camera.projectionMatrix);
    // lookAt keeps the image upright, which mirrors it sideways: flip x back
    mirror.projectionMatrix.elements[8] *= -1;
    matrix.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
    // oblique near plane: nothing below the surface is drawn
    plane.set(new THREE.Vector3(0, 1, 0), 0).applyMatrix4(mirror.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = mirror.projectionMatrix.elements;
    q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(q));
    e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w; mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    mesh.visible = false; hide.forEach((o) => (o.userData.was = o.visible, o.visible = false));
   
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, mirror); renderer.setRenderTarget(null);
    mesh.visible = true; hide.forEach((o) => (o.visible = o.userData.was));
  }
  return { mesh, uniforms, reflect, resize: (w, h) => target.setSize(Math.max(2, Math.round(w)), Math.max(2, Math.round(h))) };
}
