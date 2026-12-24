import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplifyPrimitive, textureCompress, quantize, reorder, join, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'fs';
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const d = await io.read('/tmp/m/g/Models/CarConcept/glTF/CarConcept.gltf'), root = d.getRoot();
// one look only: colours are chosen in the site itself
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) p.setExtension('KHR_materials_variants', null);
for (const e of root.listExtensionsUsed()) if (/variants|iridescence|transmission/.test(e.extensionName)) e.dispose();
// Khronos marks are not ours to use: the plate, hub and dashboard get Kalibër artwork
const art = { Tireside_C: '/tmp/k3/tire.png', Khronos: '/tmp/k3/logo.png', Dash: '/tmp/k3/dash.png' };
for (const t of root.listTextures()) { if (/Khronos|Dash_E|Tireside_C/.test(t.getURI() || t.getName())) { t.setImage(fs.readFileSync(art[/Dash/.test(t.getURI() || t.getName()) ? 'Dash' : /Tire/.test(t.getURI() || t.getName()) ? 'Tireside_C' : 'Khronos'])).setMimeType('image/png'); } }
for (const m of root.listMaterials()) if (/Tireside/.test(m.getName())) m.setNormalTexture(null);
for (const m of root.listMaterials()) if (!m.getName()) m.setName('Panel');
const tri = () => root.listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((a, p) => a + p.getIndices().getCount() / 3, 0), 0);
console.log('tris', tri());
await d.transform(dedup(), weld());
const ratio = { BodyWindshieldWipers: .12, WheelFrontLRim: .5, WheelFrontRRim: .5, WheelRearLRim: .5, WheelRearRRim: .5, WheelFrontLBrakePad: .35, WheelFrontRBrakePad: .35, WheelRearLBrakePad: .35, WheelRearRBrakePad: .35, InteriorSeatsFrame1: .7 };
for (const n of root.listNodes()) if (ratio[n.getName()] && n.getMesh()) for (const p of n.getMesh().listPrimitives()) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: ratio[n.getName()], error: .0008 });
console.log('tris', tri());
// static parts lose their names so they can be merged; moving parts keep theirs
const keep = /^(BodyDoor[LR]Color1|BodyHood|BodyRearPanelsColor1|Wheel(Front|Rear)[LR]|InteriorSteeringCylinder|InteriorSteeringDash|License Plate|BodyWindshield|BodyUnderside)$/;
for (const n of root.listNodes()) if (!keep.test(n.getName())) n.setName('');
for (const m of root.listMeshes()) m.setName('');
await d.transform(join({ keepNamed: true }), prune({ keepAttributes: false }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 82 }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
console.log('tris', tri(), 'prims', root.listMeshes().reduce((s, m) => s + m.listPrimitives().length, 0), 'nodes', root.listNodes().map((n) => n.getName()).filter(Boolean).join(' '));
for (const t of root.listTextures()) console.log(t.getName() || t.getURI(), t.getSize(), t.getImage().length);
await io.write('/home/claude/kaliber/public/3d/car.glb', d);
