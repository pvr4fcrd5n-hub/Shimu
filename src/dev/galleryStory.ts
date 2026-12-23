/**
 * Look-dev for the Biblioteca Mágica:
 *   gallery.html?view=story&id=farolito&page=3&fmt=tall|wide    one page of a story, as the reader sees it
 *   gallery.html?view=set&set=forest&time=night                 a background alone
 *   gallery.html?view=cutouts                                   every paper character, in every mood
 *   gallery.html?view=covers                                    every cover, closed and flying
 *   gallery.html?view=library&state=shelf|pick|read&id=…&page=… the hall itself
 */
import * as THREE from 'three';
import type { Stage } from '../engine/render/stage';
import { Particles } from '../engine/world/fx';
import { PopupBook } from '../engine/library/popup';
import { Cutout, cutoutIds, paperPropIds, buildPaperProp, TALL, WIDE } from '../engine/library/paper';
import { makeActor } from '../engine/library/actors';
import { bringModels } from '../engine/library/models';
import { FlyingBook, Q_SHOW, bookSeed, coverModel } from '../engine/library/book';
import { STORIES, loadStory, type SetId, type Story, type TimeId } from '../data/stories';
import type { FamilyCast } from '../data/stories/family';
import { LUNARIA_CAST } from '../data/stories/lunaria/cast';
import type { ActId, CutoutId, EmblemId, MoodId } from '../data/stories/types';
import type { AvatarSpec } from '../core/types';

const CUT_COLORS: Record<string, string> = {
  star: '#FFD25E', lumi: '#FFD96B', cloud: '#FFFFFF', moon: '#FFE9A6', sun: '#FFD45E', drop: '#7FC8F0', seed: '#DDA465', seed_root: '#DDA465', seedling: '#DDA465', bud: '#8FDB82', sunflower: '#FFCB3D', leaf: '#8FD67E', snowflake: '#BFE0FA', lighthouse: '#F58F86',
  boat: '#6FB7E8', whale: '#6FA8E0', octopus: '#F08FB8', book: '#8E6BC4', island: '#8FD67E', kite: '#F59A6A', lamp: '#C9785E',
};

/** Three sample families of players for the Cuentos de Lunaria. */
const FAMS: AvatarSpec[][] = [
  [{ species: 'conejito', fur: '#F6D3DF', belly: '#FFF6F0', accent: '#FF9CC0', eyes: 'sparkle' }, { species: 'gatito', fur: '#F7C08A', belly: '#FFF6E8', accent: '#F28CA8', eyes: 'oval' }, { species: 'unicornio', fur: '#FDEBFA', belly: '#FFFFFF', accent: '#A98BE0', eyes: 'sparkle' }],
  [{ species: 'panda', fur: '#FFFFFF', belly: '#FFFFFF', accent: '#5A4C6E', eyes: 'dot' }, { species: 'ajolote', fur: '#FFB8CE', belly: '#FFF0F4', accent: '#F0708F', eyes: 'oval' }, { species: 'zorrito', fur: '#F29A5C', belly: '#FFF3E0', accent: '#8A4A3C', eyes: 'oval' }],
  [{ species: 'osito', fur: '#8E5E4A', belly: '#F2D9B8', accent: '#F28CA8', eyes: 'dot' }, { species: 'perrito', fur: '#C9B4F4', belly: '#FFFFFF', accent: '#7E5CB4', eyes: 'sparkle' }, { species: 'conejito', fur: '#9BC8F0', belly: '#FFFFFF', accent: '#5B86D8', eyes: 'sleepy' }],
];
const sample = (n: number): FamilyCast => { const [a, b, c] = FAMS[n]; return { a: { name: 'Mía', avatar: a, outfit: {} }, b: { name: 'Vale', avatar: b, outfit: {} }, c: { name: 'Caro', avatar: c, outfit: {} }, bro: '', pa: '', ma: '', fox: '', boy: '' }; };

export async function showStory(stage: Stage, view: string, params: URLSearchParams, extras: ((dt: number, t: number) => void)[]): Promise<void> {
  stage.sea.mesh.visible = false; stage.sky.group.visible = false;
  stage.renderer.setClearColor('#2E3168');
  (stage.scene.fog as THREE.Fog).near = 200; (stage.scene.fog as THREE.Fog).far = 900;
  const lamp = new THREE.PointLight('#FFF4DE', 0, 9, 1.2);
  stage.scene.add(lamp);
  stage.setHour(Number(params.get('hour') ?? 20.4));
  stage.setShadowRange(3);
  const aim = (x: number, y: number, z: number, dist: number, pitch: number, yaw = 0): void => {
    stage.camera.fov = 32; stage.camera.near = 0.1;
    stage.camera.position.set(x + Math.sin(yaw) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, z + Math.cos(yaw) * Math.cos(pitch) * dist);
    stage.camera.lookAt(x, y, z);
    stage.camera.updateProjectionMatrix();
    stage.focusShadow(new THREE.Vector3(x, 0, z));
  };
  const particles = new Particles();
  stage.scene.add(particles.group);
  extras.push(dt => particles.update(dt));

  if (view === 'cutouts') {
    const moods: MoodId[] = ['happy', 'sad', 'sleepy', 'surprise', 'angry'];
    const some = params.get('ids')?.split(',');
    if (some) {
      some.forEach((spec, i) => {
        const [, id, color, mood] = /^([a-z_0-9]+)(?:@(#[0-9A-Fa-f]{6}))?(?::([a-z]+))?$/.exec(spec) ?? [];
        const c = new Cutout(id as CutoutId, color ?? CUT_COLORS[id] ?? '#FFFFFF', i / 17);
        c.root.position.set((i - (some.length - 1) / 2) * 1.35, 0, 0); c.play((params.get('act') ?? 'idle') as ActId, (mood ?? 'happy') as MoodId);
        stage.scene.add(c.root); extras.push((dt, t) => c.update(dt, t));
      });
      lamp.position.set(-0.4, 1.7, 3.4); lamp.intensity = 9; lamp.distance = 16;
      const tan = Math.tan((32 * Math.PI) / 360);
      aim(0, 0.6, 0, Math.max((some.length * 1.35) / (2 * tan * (innerWidth / innerHeight)), 1.7 / (2 * tan)), 0.12);
      return;
    }
    const ids = cutoutIds();
    ids.forEach((id, i) => {
      const c = new Cutout(id as CutoutId, CUT_COLORS[id] ?? '#FFFFFF', i / 17);
      c.root.position.set((i % 6 - 2.5) * 1.25, -Math.floor(i / 6) * 1.55, 0);
      c.play('idle', moods[i % 5]);
      stage.scene.add(c.root);
      extras.push((dt, t) => c.update(dt, t));
    });
    paperPropIds().forEach((id, i) => { const o = buildPaperProp(id); o.position.set((i % 7 - 3) * 1.15, -4.9 - Math.floor(i / 7) * 1.4, 0); stage.scene.add(o); });
    lamp.position.set(0, 0, 5); lamp.intensity = 24; lamp.distance = 20;
    aim(0, -2.6, 0, 15.5, 0.05);
    return;
  }
  // ?view=props&ids=trunk,moon_mirror:{"moons":3},yarn@%23E8E4F8    some paper props, big; ?view=cutouts&ids=spark,weaver@%23A19DBC:sad   some characters
  if (view === 'props') {
    const specs = (params.get('ids') ?? '').split(/,(?![^{]*\})/).filter(Boolean), cols = Math.min(specs.length, Number(params.get('cols') ?? 5)), gap = Number(params.get('gap') ?? 1.35);
    specs.forEach((spec, i) => {
      const [, id, color, state] = /^([a-z_0-9]+)(?:@(#[0-9A-Fa-f]{6}))?(?::(\{.*\}))?$/.exec(spec) ?? [];
      if (!id) throw new Error(`cannot read ${spec}`);
      const o = buildPaperProp(id, color, state ? JSON.parse(state) as Record<string, string | number | boolean> : {}), update = o.userData.update as ((dt: number, t: number) => void) | undefined;
      o.position.set((i % cols - (cols - 1) / 2) * gap, -Math.floor(i / cols) * gap, 0); o.rotation.y = Number(params.get('turn') ?? 0);
      stage.scene.add(o);
      if (update) extras.push(update);
    });
    const rows = Math.ceil(specs.length / cols), tan = Math.tan((32 * Math.PI) / 360);
    lamp.position.set(-0.4, 1.7, 3.4); lamp.intensity = 9; lamp.distance = 16;
    aim(0, 0.5 - ((rows - 1) * gap) / 2, 0, Math.max((cols * gap) / (2 * tan * (innerWidth / innerHeight)), (rows * gap + 0.1) / (2 * tan)), 0.16);
    return;
  }
  // ?view=cast&who=fai,a,b,c,bro,papa,mama,abuela&fam=0|1|2&act=wave&mood=happy    the people of Lunaria in a row (fam = three sample families)
  if (view === 'cast') {
    const who = (params.get('who') ?? 'fai').split(','), gap = Number(params.get('gap') ?? 1.25);
    const family = sample(Number(params.get('fam') ?? 0));
    const tale = { ...STORIES[0], cast: LUNARIA_CAST, pages: [], quiz: [] } as Story;
    who.forEach((id, i) => {
      const s = makeActor(id, tale, { you: null, pet: null, family }, 0.1 + i * 0.13);
      if (!s) throw new Error(`nobody is called ${id}`);
      s.root.position.set((i - (who.length - 1) / 2) * gap, 0, 0); s.root.scale.multiplyScalar(s.size); s.root.rotation.y = Number(params.get('turn') ?? 0);
      s.play((params.get('act') ?? 'idle') as ActId, (params.get('mood') ?? 'happy') as MoodId);
      const g = new THREE.Group(); g.add(s.root); stage.scene.add(g); extras.push((dt, t) => s.update(dt, t));
    });
    lamp.position.set(-0.4, 2, 4); lamp.intensity = 12; lamp.distance = 20;
    const tan = Math.tan((32 * Math.PI) / 360);
    aim(0, 0.75, 0, Math.max((who.length * gap) / (2 * tan * (innerWidth / innerHeight)), 2.1 / (2 * tan)), 0.12);
    return;
  }
  if (view === 'covers') {
    const emblems: EmblemId[] = ['star', 'moon', 'sun', 'heart', 'cloud', 'leaf', 'flower', 'shell', 'snow', 'drop', 'key', 'letter', 'paw', 'crown', 'pixel', 'print'];
    const cs = [['#4F7FC4', '#FFE27A'], ['#8E6BC4', '#B6ECC4'], ['#E8806A', '#FFF0C0'], ['#3FA68E', '#FFE27A'], ['#D9668F', '#FFE3EE'], ['#5B63B8', '#C9D4FF'], ['#E0A03C', '#FFF6DC']];
    emblems.forEach((e, i) => {
      const [color, trim] = cs[i % cs.length], o = coverModel({ color, trim, emblem: e });
      o.position.set((i % 7 - 3) * 0.56, 0.75 - Math.floor(i / 7) * 0.72, 0); o.rotation.y = -0.24;
      stage.scene.add(o);
    });
    for (let i = 0; i < 6; i++) {
      const [color, trim] = cs[i], b = new FlyingBook({ color, trim, emblem: emblems[i] }, i / 7);
      b.root.position.set((i % 3 - 1) * 1.1, -0.95 - Math.floor(i / 3) * 0.75, 0);
      b.root.rotation.set(0.35, i * 0.5 - 1, 0);
      stage.scene.add(b.root);
      extras.push(dt => b.flap(dt, i / 5));
    }
    const s = new FlyingBook({ color: '#4F7FC4', trim: '#FFE27A', emblem: 'moon' }, bookSeed('x'));
    s.root.position.set(1.75, -1.2, 0.3); s.root.quaternion.copy(Q_SHOW); s.open = 0; s.ease(0, 1);
    stage.scene.add(s.root);
    lamp.position.set(0, 0.5, 3); lamp.intensity = 8;
    aim(0, -0.25, 0, 5.6, 0.1);
    return;
  }

  const wide = params.get('fmt') ? params.get('fmt') === 'wide' : innerWidth > innerHeight;
  if (view === 'library') {
    const { LibraryScene } = await import('../engine/world/library');
    const lib = new LibraryScene(particles, () => {});
    stage.scene.add(lib.group); lib.group.visible = true;
    lib.show({
      books: STORIES.map(b => ({ id: b.id, cover: b.cover, read: false })), pet: null,
      you: { avatar: { species: 'conejito', fur: '#F6D3DF', belly: '#FFF6F0', accent: '#FF9CC0', eyes: 'sparkle' }, outfit: {} },
    });
    lib.enter(wide);
    const id = params.get('id') ?? STORIES[0].id, state = params.get('state') ?? 'shelf';
    if (state === 'pick') lib.cue({ op: 'pick', id });
    if (state === 'read') { const story = await loadStory(id); if (story) lib.cue({ op: 'open', story, page: Number(params.get('page') ?? 1) }); }
    const fov = innerWidth < innerHeight ? 40 : 32, th = Math.tan((fov * Math.PI) / 360), asp = innerWidth / innerHeight;
    extras.push((dt, t) => {
      lib.update(dt, t); lib.lamp(lamp);
      const v = lib.view(), d = Math.max(v.across / (2 * th * asp), v.tall / (2 * th));
      stage.camera.fov = fov;
      stage.camera.position.set(v.x, v.y + Math.sin(v.pitch) * d, v.z + Math.cos(v.pitch) * d);
      stage.camera.lookAt(v.x, v.y, v.z); stage.camera.updateProjectionMatrix();
      stage.setShadowRange(v.range); stage.focusShadow(new THREE.Vector3(v.x, v.y, v.z));
    });
    (window as unknown as { __lib: unknown }).__lib = lib;
    return;
  }
  const f = wide ? WIDE : TALL;
  const book = new PopupBook(particles);
  book.setFormat(wide);
  stage.scene.add(book.group);
  let story: Story | null;
  if (view === 'set') {
    const set = (params.get('set') ?? 'meadow') as SetId, time = (params.get('time') ?? 'day') as TimeId;
    story = { ...STORIES[0], pages: [{ text: '', scene: { set, time, cast: [{ who: 'mora', x: -0.4, z: 0.2, does: 'wave' }, { who: 'lumi', x: 0.4, z: 0, does: 'cheer' }] } }], quiz: [] };
  } else story = await loadStory(params.get('id') ?? 'farolito');
  if (!story) throw new Error('no such story');
  await bringModels(story);
  book.load(story, { you: { avatar: { species: 'conejito', fur: '#F6D3DF', belly: '#FFF6F0', accent: '#FF9CC0', eyes: 'sparkle' }, outfit: {} }, pet: null, family: sample(Number(params.get('fam') ?? 0)) });
  const page = Number(params.get('page') ?? 1);
  if (page > 0) book.open(page);
  extras.push((dt, t) => {
    book.update(dt, t);
    lamp.color.copy(book.light); lamp.intensity = book.lightPower * 7.5;
  });
  lamp.position.set(-0.4, 1.7, 2.1);
  // the page across the width, or as high as fits
  const tan = Math.tan((32 * Math.PI) / 360), aspect = innerWidth / innerHeight;
  const dist = Math.max((2 * f.hw + 0.26) / (2 * tan * aspect), (f.back + 1.0) / (2 * tan));
  aim(0, f.back * 0.36, 0, dist, Number(params.get('pitch') ?? 0.36));
  (window as unknown as { __book: PopupBook }).__book = book;
  const pages = story.pages.length;
  (window as unknown as { __story: unknown }).__story = { pages, go: (n: number) => { book.open(n); for (let i = 0; i < 90; i++) { book.update(0.05, 3 + i * 0.05); particles.update(0.05); } } }; // (straight to the page standing)
}
