// node tools/pack.mjs — build/*.glb from Blender -> public/models, quantized and meshopt-compressed (geometry untouched)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, reorder, quantize, prune, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { readdirSync, statSync } from 'node:fs';
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
for (const f of readdirSync('build').filter((f) => f.endsWith('.glb'))) {
  const doc = await io.read('build/' + f);
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) for (const a of p.listSemantics()) if (/^(COLOR|TEXCOORD)/.test(a)) p.setAttribute(a, null);
  await doc.transform(weld(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 10, quantizeGeneric: 8, quantizationVolume: 'mesh' }));
  await io.write('public/models/' + f, doc);
  console.log(f, statSync('build/' + f).size, '->', statSync('public/models/' + f).size, doc.getRoot().listMeshes()[0].listPrimitives()[0].listSemantics().join());
}
