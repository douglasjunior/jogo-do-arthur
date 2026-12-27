import * as THREE from 'three';

export function criarBrilhos(ctx) {
  const brilhosCometa = new Map(), rastros = new Map(), corCometa = new THREE.Color(), ponto = new THREE.Vector3();

  function restaurarCometa(k) {
    const brilho = brilhosCometa.get(k);
    if (!brilho) return;
    for (const [malha, original] of brilho.pecas) malha.material = original;
    for (const material of brilho.copias.values()) material.dispose();
    brilhosCometa.delete(k);
  }

  function iluminarCometa(k, tempo, soltaRastro) {
    if (!brilhosCometa.has(k)) {
      const pecas = [], copias = new Map();
      k.m.grupo.traverse((m) => {
        const original = m.material;
        if (!m.isMesh || !original?.emissive || !original.depthWrite) return;
        if (!copias.has(original)) copias.set(original, original.clone());
        pecas.push([m, original]);
        m.material = copias.get(original);
      });
      brilhosCometa.set(k, { pecas, copias });
    }
    const brilho = brilhosCometa.get(k);
    let fase = 0;
    for (const material of brilho.copias.values()) {
      material.emissive.setHSL((tempo * 1.1 + fase) % 1, 1, 0.48);
      material.emissiveIntensity = 0.85;
      fase += 0.035;
    }
    if (soltaRastro && (rastros.get(k) ?? 0) <= tempo) {
      rastros.set(k, tempo + 0.035);
      const s = k.s - 2 * Math.cos(k.a), d = k.d - 2 * Math.sin(k.a);
      ctx.posicao(s, d, 1.2, ponto);
      ctx.soltar(ponto, corCometa.setHSL((tempo * 2.7) % 1, 0.95, 0.72).getHex(), 3, 7, 0.5);
    }
  }

  function atualizar(k, tempo, soltaRastro) {
    if (k.cometa > 0) iluminarCometa(k, tempo, soltaRastro);
    else {
      restaurarCometa(k);
      rastros.delete(k);
    }
  }

  function limpar(fimDaCorrida) {
    if (fimDaCorrida) rastros.clear();
    for (const k of brilhosCometa.keys()) restaurarCometa(k);
  }

  return { atualizar, restaurarCometa, limpar };
}
