/**
 * Huerto (`garden`, sheet): one plot (`garden(save, env, pid, [plot])`), the island stays visible.
 *   empty    a soft soil bed; the seeds in the Mochila as tiles (tap one, see what it grows into)
 *            → "Plantar" (`plantSeed`). No seeds → "Compra semillas con Tito" (opens the Tiendita).
 *   growing  the little plant grows with each watered day (stage / days), "Día 1 de 3";
 *            "Regar" (`waterPlot`, drops fall) or "Ya la regaste hoy" with a check.
 *   ripe     the plant is full of fruit or flowers → "Cosechar" (`harvestPlot`) → confetti and
 *            "¡Cosechaste 3 Fresas!", then the bed is ready again.
 * Plants never wilt: nothing here ever scolds.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { garden } from '../../core/selectors';
import type { ItemId } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave } from '../app/context';
import { Button, Icon, Panel, ProgressBar, confetti, cx } from '../kit';
import { ItemPic, ThumbTile, centerOf, plural, pluralName, useOnce } from './shop/parts';
import { GardenArt } from './garden/GardenArt';
import './Garden.css';

function GardenScreen({ props, close }: ScreenComponentProps<'garden'>) {
  const app = useApp();
  const pid = useProfileId();
  const plotId = props.plot;
  const info = useSave((s, env) => (pid ? garden(s, env, pid, [plotId]) : null), [pid, plotId]);
  const [seed, setSeed] = useState<ItemId | null>(null);
  const [harvest, setHarvest] = useState<{ item: ItemId; qty: number } | null>(null);
  const [splash, setSplash] = useState(0);
  const [justPlanted, setJustPlanted] = useState(false);
  const art = useRef<HTMLDivElement>(null);
  const once = useOnce();

  const plot = info?.plots[0];
  const seeds = info?.seeds ?? [];
  // keep a valid seed picked
  useEffect(() => {
    if (!seeds.length) { if (seed) setSeed(null); return; }
    if (!seed || !seeds.some(s => s.item === seed)) setSeed(seeds[0].item);
  }, [seeds.map(s => s.item).join(',')]);

  if (!info || !plot) return null;
  const items = app.game.data.items;
  const plant = plot.plant;
  const seedDef = plant ? items[plant.seed] : seed ? items[seed] : undefined;
  const grows = seedDef?.seed?.grows;
  const growsName = grows ? items[grows]?.name ?? '' : '';
  const num = plotId.match(/\d+/)?.[0];
  const title = num ? `Huerto ${num}` : 'Huerto';

  const plantIt = once((): void => {
    if (!seed) return;
    if (!app.ok(app.actions.plantSeed(plotId, seed))) return;
    app.audio.sfx('collect', { pitch: 0.8 });
    setHarvest(null);
    setJustPlanted(true);
  });
  const water = once((): void => {
    const r = app.ok(app.actions.waterPlot(plotId));
    if (!r) return;
    app.audio.sfx('water');
    setJustPlanted(false);
    setSplash(n => n + 1);
    if (r.ripe) setTimeout(() => { app.audio.sfx('chime'); confetti({ origin: centerOf(art.current), count: 40 }); }, 700);
  });
  const reap = once((): void => {
    const r = app.ok(app.actions.harvestPlot(plotId));
    if (!r) return;
    app.audio.sfx('fruitDrop');
    confetti({ origin: centerOf(art.current), count: 80 });
    setHarvest(r);
  });

  let state: 'empty' | 'growing' | 'ripe' = 'empty';
  if (plant) state = plot.ripe ? 'ripe' : 'growing';

  let footer = null;
  if (state === 'empty' && seeds.length) {
    footer = <Button variant="good" size="lg" block icon="seed" onClick={plantIt} disabled={!seed}>Plantar</Button>;
  } else if (state === 'empty') {
    footer = <Button variant="primary" size="md" block icon="shop" onClick={() => app.ui.open('shop', { tab: 'buy' })} class="s-gdn__buy">Compra semillas con Tito</Button>;
  } else if (state === 'growing') {
    footer = plot.wateredToday
      ? <div class="s-gdn__done"><Icon name="check" size={26} mono /><span>Ya la regaste hoy. ¡Vuelve mañana!</span></div>
      : <Button tone="sky" size="lg" block icon="water" onClick={water}>Regar</Button>;
  } else {
    footer = <Button variant="good" size="lg" block icon="fruit" onClick={reap}>Cosechar</Button>;
  }

  return (
    <Panel title={title} icon="seed" iconTone="leaf" onClose={close} class={cx('s-gdn', `is-${state}`, harvest && state === 'empty' && 'has-harvest')} footer={footer}>
      <div class="s-gdn__stage" ref={art}>
        <GardenArt
          stage={plant?.stage ?? 0}
          days={plot.daysToRipe || 3}
          planted={!!plant}
          ripe={plot.ripe}
          wet={plot.wateredToday}
          produce={grows}
          splash={splash}
        />
        {state === 'ripe' && grows && (
          <span class="s-gdn__bubble"><ItemPic item={grows} size={64} tone="honey" /></span>
        )}
      </div>

      {harvest && state === 'empty' && (
        <div class="s-gdn__harvest" role="status">
          <ItemPic item={harvest.item} size={72} tone="honey" />
          <p><b>¡Cosechaste {harvest.qty} {pluralName(items[harvest.item]?.name ?? '', harvest.qty)}!</b><span>Ya están en tu Mochila.</span></p>
        </div>
      )}

      {state === 'empty' && (seeds.length ? (
        <section class="s-gdn__pick">
          <h3 class="s-gdn__h">{harvest ? '¿Plantamos otra?' : '¿Qué plantamos?'}</h3>
          <div class="s-gdn__seeds">
            {seeds.map(s => (
              <ThumbTile key={s.item} item={s.item} count={s.qty} size="sm" selected={seed === s.item} onClick={() => setSeed(s.item)} />
            ))}
          </div>
          {seed && grows && (
            <p class="s-gdn__will" key={seed}>
              <ItemPic item={grows} size={48} tone="honey" />
              <span>En {plural(seedDef?.seed?.days ?? 3, 'día', 'días')} te da <b>{pluralName(growsName, 2)}</b>.</span>
            </p>
          )}
        </section>
      ) : (
        <div class="s-gdn__none">
          <b>Aún no tienes semillas</b>
          <span>Tito las vende en la Tiendita. ¡Crecen rapidito!</span>
        </div>
      ))}

      {state === 'growing' && (
        <section class="s-gdn__grow">
          <p class="s-gdn__line">
            {justPlanted ? '¡Plantada! Ahora dale agüita.' : plot.wateredToday ? `¡Qué rico! Ya creció un poquito.` : 'Tiene sed. ¿La riegas?'}
          </p>
          <ProgressBar value={plant!.stage} max={plot.daysToRipe} tone="leaf" size="lg" label={growsName || 'Creciendo'} valueText={`Día ${plant!.stage} de ${plot.daysToRipe}`} />
        </section>
      )}

      {state === 'ripe' && (
        <p class="s-gdn__line is-ripe">¡Lista para cosechar! Ya dio {pluralName(growsName, 2)}.</p>
      )}
    </Panel>
  );
}

defineScreen({ id: 'garden', layout: 'sheet', component: GardenScreen });
