// Smoke: one practice lesson of a pack, every answer right, with pictures of each question type.
import { lessonHelpers } from './lesson-lib.mjs';
export default async function (api) {
  const { s, shot, log, wait } = api;
  const h = lessonHelpers(api);
  const who = Number(process.env.WHO ?? 0);
  await h.newFamily({ who });
  const pack = process.env.PACK ?? 'ingles-inicio';
  const skills = process.env.SKILLS ? process.env.SKILLS.split(',') : undefined;
  const ok = await s((x, o) => x.dev.lesson({ packId: o.pack, skills: o.skills, mode: o.mode, questions: o.n }), { pack, skills, mode: process.env.MODE ?? 'learn', n: Number(process.env.N ?? 8) });
  log('opened', ok, JSON.stringify(await h.stack()));
  await wait(900);
  await shot('open');
  const steps = await h.playLesson({ shots: true, tag: pack.slice(0, 6), wrong: !!process.env.WRONG });
  await wait(2600);
  await shot('summary');
  log('save', JSON.stringify(await h.save()).slice(0, 400));
}
