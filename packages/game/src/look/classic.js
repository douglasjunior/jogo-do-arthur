// The first look of the game: soft matte colors, lit by the sky and the sun.
import * as THREE from 'three';

export const classic = {
  screenColor: '', // Shaders write straight to the screen.
  rehearsal: null, // Where to draw something once, just to have it ready.
  roundness: 1, // How many times more sides round shapes get.
  prepare(render) {
    render.shadowMap.enabled = true;
    render.shadowMap.type = THREE.PCFShadowMap;
  },
  surface: (finish, options) => (finish === 'gold'
    ? new THREE.MeshPhongMaterial({ specular: 0xffffff, ...options })
    : new THREE.MeshLambertMaterial(options)),
  // Many parts of different colors in one mesh.
  merged: () => new THREE.MeshLambertMaterial({ vertexColors: true }),
  finishOf: () => null, // Merged parts all look alike.
  light(scene, { skyLight, sun }, { high, low, light = 2.1, sunIntensity = 2.4, sunColor = 0xfff1d0 }) {
    skyLight.color.setHex(high); skyLight.groundColor.setHex(low);
    skyLight.intensity = light;
    sun.intensity = sunIntensity; sun.color.setHex(sunColor);
  },
  draw(render, scene, camera) { render.render(scene, camera); },
};
