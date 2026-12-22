/**
 * Visita (`visitor`, modal): a sibling. Send today's Cariñito (`carinito`, `sendCarinito`).
 *   pick     the twin's picture, four little postcards to choose from, "+5 perlas para Sol",
 *            "Mandar Cariñito" (and Saludar, which waves in the world)
 *   sent     the postcard flies into an envelope, hearts, "¡Listo! Sol lo verá en su Buzón."
 *   done     already sent to this sibling today → says so kindly, and with three players offers
 *            the other sibling (one Cariñito per sender → receiver pair per day).
 * The sibling's pet (Mi mascota) shows with them: its face, its name and its Cariño, or the egg.
 * Nothing leaves the sender's wallet: the pearls are a present from the island.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../core/config';
import { carinito, otherProfiles, pet as petOf, type PetInfo, type ProfileCard } from '../../core/selectors';
import { PETS } from '../../data/pets';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave, useThumb } from '../app/context';
import { Button, EmptyState, Icon, Panel, confetti, cx, prefersReducedMotion, uiSound, type IconName, type Tone } from '../kit';
import { centerOf, useOnce } from './shop/parts';
import { updatedText } from '../cloud/model';
import { useNow } from '../cloud/useCloud';
import { GiftStrip } from './gift/door';
import { petLookOf } from './pet/model';
import './Visitor.css';

/** Each postcard's picture and colour (same order as the core's CARINITO_MESSAGES). */
const CARD_LOOK: { icon: IconName; tone: Tone }[] = [
  { icon: 'hug', tone: 'berry' },
  { icon: 'star', tone: 'honey' },
  { icon: 'pearl', tone: 'sky' },
  { icon: 'sun', tone: 'leaf' },
];

const WAVES = ['¡Hola, hola!', '¡Qué gusto verte!', '¡Choca esos cinco!', '¡Vamos a jugar!'];

function VisitorScreen({ props, close }: ScreenComponentProps<'visitor'>) {
  const app = useApp();
  const pid = useProfileId();
  const twin = useSave(s => otherProfiles(s, pid).find(t => t.id === props.profile) ?? null, [pid, props.profile]);
  const car = useSave((s, env) => (pid ? carinito(s, env, pid) : null), [pid]);
  const pet = useSave((s, env) => petOf(s, env, props.profile), [props.profile]);
  const [pick, setPick] = useState(0);
  const [sent, setSent] = useState<number | null>(null);
  const [wave, setWave] = useState<string | null>(null);
  const waves = useRef(0);
  const btn = useRef<HTMLDivElement>(null);
  const once = useOnce();
  const now = useNow();
  // family cloud: a sibling on another device may have news; a round soon (unlinked: nothing)
  useEffect(() => { app.cloud.soon(); }, [app]);

  if (!twin || !car) {
    return (
      <Panel title="Visita" icon="hug" iconTone="berry" onClose={close} class="s-vis">
        <EmptyState icon="hug" title="No hay nadie por aquí" text="Vuelve a la isla a jugar."
          action={<Button variant="secondary" icon="back" onClick={close}>Volver</Button>} />
      </Panel>
    );
  }

  const name = twin.name;
  // one Cariñito per sender → receiver pair per day: this twin is either open or already got mine
  const canReceive = car.targets.some(t => t.id === twin.id);
  const other = car.targets.find(t => t.id !== twin.id);
  const state: 'pick' | 'sent' | 'mine' = sent !== null ? 'sent' : canReceive ? 'pick' : 'mine';

  const send = once((): void => {
    const r = app.ok(app.actions.sendCarinito(twin.id, pick));
    if (!r) return;
    app.audio.sfx('letter');
    const at = centerOf(btn.current);
    if (!prefersReducedMotion()) confetti({ origin: at, count: 70 });
    app.world.emote('wave');
    setSent(pick);
  });

  const sayHi = (): void => {
    app.world.emote('wave');
    app.audio.sfx('chime', { pitch: 1 + (waves.current % 3) * 0.12 });
    setWave(WAVES[waves.current++ % WAVES.length]);
  };

  // a sibling who plays on another device: when their device last saved (small, calm)
  const ago = !twin.here && twin.seenAt !== null ? updatedText(now, twin.seenAt) : null;
  const msgs = car.messages;
  const reward = CONFIG.carinito.receiverPearls;

  return (
    <Panel
      title={`Visita de ${name}`}
      icon="hug"
      iconTone="berry"
      onClose={close}
      class={cx('s-vis', `is-${state}`)}
      footer={
        <div class="s-vis__foot" ref={btn}>
          <Button variant="secondary" icon="hand" onClick={sayHi} class="s-vis__hi">Saludar</Button>
          {state === 'pick'
            ? <Button variant="primary" icon="heart" onClick={send} class="s-vis__send">Mandar Cariñito</Button>
            : <Button variant="good" icon="check" onClick={close} class="s-vis__send">¡Listo!</Button>}
        </div>
      }
    >
      <div class="s-vis__body">
        {state === 'pick' ? (
          <div class="s-vis__top">
            <Twin twin={twin} wave={wave} happy={false} small />
            {/* beside the small picture there is no room under the name: "Actualizado hace …" and the pet go under the question */}
            <div class="s-vis__ask-col">
              <h3 class="s-vis__ask">¿Qué Cariñito le mandas a {name}?</h3>
              {ago && <span class="s-vis__ago">{ago}</span>}
              <PetChip info={pet} />
            </div>
          </div>
        ) : <Twin twin={twin} wave={wave} happy={state === 'sent'} ago={ago} pet={pet} />}

        {state === 'pick' && (
          <section class="s-vis__pick">
            <div class="s-vis__cards" role="radiogroup" aria-label="Elige un mensaje">
              {msgs.map((m, i) => {
                const look = CARD_LOOK[i % CARD_LOOK.length];
                const on = pick === i;
                return (
                  <button
                    key={i}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    class={cx('s-vis__card', `tone-${look.tone}`, on && 'is-on')}
                    style={{ '--i': i } as Record<string, number>}
                    onClick={() => { if (!on) { uiSound('tap'); setPick(i); } }}
                  >
                    <span class="s-vis__stamp"><Icon name={look.icon} size={40} /></span>
                    <span class="s-vis__cardText">
                      <b>{m.title}</b>
                      <span>{m.body}</span>
                    </span>
                    <span class="s-vis__tick" aria-hidden="true"><Icon name="check" size={22} mono /></span>
                  </button>
                );
              })}
            </div>
            <p class="s-vis__gift">
              <Icon name="pearl" size={30} />
              <span><b>+{reward} perlas</b> de regalo para {name}</span>
            </p>
          </section>
        )}

        {state === 'sent' && sent !== null && (
          <section class="s-vis__sent" aria-live="polite">
            <div class="s-vis__fly" aria-hidden="true">
              <span class={cx('s-vis__mini', `tone-${CARD_LOOK[sent % CARD_LOOK.length].tone}`)}>
                <Icon name={CARD_LOOK[sent % CARD_LOOK.length].icon} size={34} />
              </span>
              <span class="s-vis__env"><Icon name="mail" size={88} /></span>
              {[0, 1, 2, 3, 4].map(i => <i key={i} class="s-vis__heart" style={{ '--i': i } as Record<string, number>}><Icon name="heart" size={26} /></i>)}
            </div>
            <h3 class="s-vis__big">¡Cariñito enviado!</h3>
            <p class="s-vis__line">{name} lo verá en su Buzón, con <b>{reward} perlas</b> de regalo.</p>
          </section>
        )}

        {state === 'mine' && (
          <section class="s-vis__done">
            <span class="s-vis__doneIcon"><Icon name="check" size={44} mono /></span>
            <h3 class="s-vis__big">Ya le mandaste un Cariñito a {name} hoy</h3>
            <p class="s-vis__line">
              {other ? <>¡Mañana le mandas otro! A {other.name} todavía le puedes mandar uno hoy.</> : '¡Mañana le mandas otro! Por ahora, ¡salúdense!'}
            </p>
            {other && <Button variant="primary" size="md" icon="heart" onClick={() => app.ui.replace('visitor', { profile: other.id })}>Mandar a {other.name}</Button>}
          </section>
        )}
        <GiftStrip to={twin.id} replace />
      </div>
    </Panel>
  );
}

/** The sibling's pet: its face, its name and its Cariño; an egg while it has not hatched. Nothing without one. */
function PetChip({ info }: { info: PetInfo }) {
  const look = petLookOf(info);
  const thumb = useThumb(look ? { kind: 'pet', pet: { ...look, asks: null }, size: 128 } : null);
  if (!look || !info.species) return null;
  const egg = look.stage === 'egg';
  const def = PETS[info.species];
  return (
    <span class={cx('s-vis__pet', egg && 'is-egg')} data-pet={look.stage} role="img"
      aria-label={egg ? 'Cuida un huevo' : `Su mascota: ${info.name || def.name}. Cariño nivel ${info.bond.level}`}>
      <span class="s-vis__pet-pic">{thumb ? <img src={thumb} alt="" draggable={false} /> : <Icon name="pet" size={26} />}</span>
      {/* short: beside the small picture the column is narrow, and the face already says "a pet" */}
      <span class="s-vis__pet-text">{egg ? <>Cuida un <b>huevo</b></> : <b>{info.name || 'Su mascota'}</b>}</span>
      {!egg && <span class="s-vis__pet-bond"><Icon name="heart" size={20} />{info.bond.level}</span>}
    </span>
  );
}

function Twin({ twin, wave, happy, small, ago, pet }: { twin: ProfileCard; wave: string | null; happy: boolean; small?: boolean; ago?: string | null; pet?: PetInfo }) {
  const thumb = useThumb({ kind: 'avatar', avatar: twin.avatar, outfit: twin.outfit, pose: 'full', size: 320 });
  return (
    <div class={cx('s-vis__twin', happy && 'is-happy', small && 'is-small')}>
      <span class="s-vis__glow" aria-hidden="true" />
      {thumb
        ? <img class="s-vis__pic" src={thumb} alt={twin.name} draggable={false} />
        : <span class="s-vis__pic s-vis__pic--none" aria-label={twin.name}><Icon name="hug" size={72} /></span>}
      <span class="s-vis__name">{twin.name}</span>
      {ago && <span class="s-vis__ago">{ago}</span>}
      {pet && <PetChip info={pet} />}
      {wave && <span class="s-vis__wave" key={wave}>{wave}</span>}
    </div>
  );
}

defineScreen({ id: 'visitor', layout: 'modal', component: VisitorScreen });
