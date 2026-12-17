// Bird's-eye picture of the whole island + a triangle/draw-call breakdown.
__w.debug.freeCam(true);
const half = __isl.def.half, cam = __stage.camera;
cam.fov = 34; cam.updateProjectionMatrix();
cam.position.set(0, half * 2.2, half * 0.75); cam.lookAt(0, 1, -1);
__stage.setShadowRange(half + 10); __stage.focusShadow({ x: 0, y: 1, z: 0 });
await new Promise(r => setTimeout(r, 1200));
const tri = o => { const g = o.geometry; return Math.round((g.index ? g.index.count : g.attributes.position.count) / 3); };
let staticTris = 0, propTris = 0, meshes = 0;
__isl.group.traverse(o => { if (!o.isMesh) return; meshes++; let c = o; while (c.parent && c.parent !== __isl.group) c = c.parent; if (__isl.props.some(p => p.obj === c)) propTris += tri(o); else staticTris += tri(o); });
return { islandMeshes: meshes, staticTris, propsWithIdTris: propTris, propsWithId: __isl.props.length, colliders: __isl.colliders.length, frame: __w.stats ? __w.stats() : null };
