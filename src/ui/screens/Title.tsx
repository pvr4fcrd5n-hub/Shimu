/**
 * Title (`title`, bare, world cinematic): the live island turns slowly behind. The Shimu logo with
 * Lumi on top, "¿Quién juega hoy?" and one big card per player at the bottom; the middle stays
 * clear so the island shows. "Nuevo jugador" while the family has room; a small "Zona de papás".
 *
 * The family cloud (docs/FAMILY_CLOUD.md §7; the view and its three cases: ./title/TitleView.tsx):
 *  - a device with no players, on a site that offers the cloud (one ping per page load): "Ya
 *    tenemos familia" → the code → "¿Quién juega aquí?" → the game as the player brought here (the
 *    family's PIN first), the creator ("Jugador nuevo"), or this title as a parents' device ("Nadie").
 *    Leaving half-way keeps the device sane: not linked yet, or linked with nobody playing here.
 *  - a linked device: the family's players on other devices as small cards after the local ones;
 *    one tap opens "Luna juega en otro dispositivo." with "Traer aquí" (PIN) and "Cerrar".
 *  - a parents' device (linked, nobody plays here): the small cards and a clear "Zona de papás".
 * Not linked and not offered: exactly the title as before the cloud.
 */
import { useEffect, useState } from 'preact/hooks';
import { profileList, type ProfileCard } from '../../core/selectors';
import { CONFIG } from '../../core/config';
import type { CloudError } from '../../core/cloud';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useSave, useThumb } from '../app/context';
import { toast, uiSound } from '../kit';
import { JoinWithCode } from '../cloud/JoinWithCode';
import { WhoPlaysHere } from '../cloud/WhoPlaysHere';
import { askOfferOnce } from '../cloud/launch';
import { useCloudStatus, useNow } from '../cloud/useCloud';
import { Gate } from './parent/Gate';
import { titleModel } from './title/model';
import { AwaySheet, TitleFlowFrame, TitleView, type PicComponent } from './title/TitleView';
import { SingingLogo } from '../hud/secrets/SingingLogo';
import './Title.css';

/** The 3D bust of a player (the initial until it is drawn). */
const ThumbPic: PicComponent = ({ p, size }) => {
  const thumb = useThumb({ kind: 'avatar', avatar: p.avatar, outfit: p.outfit, pose: 'bust', size });
  return thumb ? <img src={thumb} alt="" draggable={false} /> : <span class="t-card__initial">{p.name.slice(0, 1).toUpperCase()}</span>;
};

function TitleScreen({ props, close }: ScreenComponentProps<'title'>) {
  const app = useApp();
  const players = useSave(save => profileList(save));
  const hasActive = useSave(save => !!save.activeProfile);
  const linked = useSave(save => !!save.cloud);
  const hasPin = useSave(save => save.family.pin !== null);
  const status = useCloudStatus();
  const now = useNow();
  const canGoBack = props.reason === 'switch' && hasActive;
  const [step, setStep] = useState<'pick' | 'join' | 'who'>('pick');
  const [away, setAway] = useState<ProfileCard | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<CloudError | null>(null);
  const [gate, setGate] = useState(false);
  const [pinOk, setPinOk] = useState(false);

  // a device without players asks the site once per page load whether it offers the family cloud
  // (usually main.tsx did already; a failure is silent: then there is simply no "Ya tenemos familia")
  const empty = players.length === 0 && !linked;
  useEffect(() => { if (empty) void askOfferOnce(app); }, [app, empty]);
  const model = titleModel(players, { linked, offered: status.available === true, maxPlayers: CONFIG.limits.maxProfiles });

  const pick = (id: string): void => {
    if (!app.ok(app.actions.selectProfile(id))) return;
    uiSound('success');
    app.ui.home();
  };

  // ── a player who plays on another device: "Traer aquí" behind the family's PIN ──
  const openAway = (id: string): void => {
    setAway(players.find(p => p.id === id) ?? null);
    setError(null);
  };
  const doBring = async (p: ProfileCard): Promise<void> => {
    setBusy(true);
    setError(null);
    const r = await app.cloud.bringHere(p.id);
    if (!r.ok && r.error === 'not_found' && app.cloud.status.get().linked && app.cloud.status.get().problem !== 'gone') {
      // "not found" can mean the whole family is gone: one round tells (then the sheet says so, no "Reintentar")
      await app.cloud.syncNow();
    }
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    uiSound('success');
    toast({ text: `${p.name} ya juega aquí.`, icon: 'home', tone: 'leaf', id: 'cloud-brought' });
    setAway(null);
  };
  const bring = (): void => {
    if (!away || busy) return;
    if (hasPin && !pinOk) { setGate(true); return; }
    void doBring(away);
  };
  const endGate = (ok: boolean): void => {
    setGate(false);
    if (!ok || !away) return;
    setPinOk(true); // asked once while this title is shown
    void doBring(away); // the PIN was right: go on with the move at once
  };

  return (
    <>
      <TitleView
        model={model}
        canGoBack={canGoBack}
        Pic={ThumbPic}
        Brand={SingingLogo}
        onBack={close}
        onPick={pick}
        onPickAway={openAway}
        onNew={() => app.ui.open('creator', {})}
        onJoin={() => setStep('join')}
        onParent={() => app.ui.open('parent', {})}
      />
      <AwaySheet p={away} now={now} busy={busy} error={error} pin={hasPin && !pinOk} Pic={ThumbPic} hidden={gate}
        gone={status.problem === 'gone'}
        onParent={() => { setAway(null); setError(null); app.ui.open('parent', {}); }}
        onBring={bring} onClose={() => { setAway(null); setError(null); }} />
      {gate && (
        <div class="s-cloud-gate t-gate" role="dialog" aria-modal="true" aria-label="PIN de la familia">
          <Gate hasPin setupDone reason={away ? `Para traer a ${away.name} a este dispositivo.` : undefined} onUnlock={() => endGate(true)} onClose={() => endGate(false)} />
        </div>
      )}
      {step === 'join' && (
        <TitleFlowFrame onClose={() => setStep('pick')}>
          <JoinWithCode onJoined={() => setStep('who')} onCancel={() => setStep('pick')} />
        </TitleFlowFrame>
      )}
      {step === 'who' && (
        // linked now: leaving here keeps the family, with nobody playing on this device yet
        <TitleFlowFrame onClose={() => setStep('pick')} closeLabel="Cerrar">
          <WhoPlaysHere
            onBrought={id => { setStep('pick'); pick(id); }}
            onNewPlayer={() => { setStep('pick'); app.ui.open('creator', {}); }}
            onDone={() => setStep('pick')}
          />
        </TitleFlowFrame>
      )}
    </>
  );
}

defineScreen({
  id: 'title',
  layout: 'bare',
  world: 'cinematic',
  // logo on top, cards at the bottom: frame the island in the band between them (a phone held
  // sideways has pills instead of cards: the band is the strip between the logo and the pills)
  insets: (w, h) => (w < h ? { top: Math.round(h * 0.2), bottom: Math.round(h * 0.38) }
    : h <= 500 ? { top: Math.round(h * 0.2), bottom: Math.round(h * 0.5) }
    : { top: Math.round(h * 0.22), bottom: Math.round(h * 0.4) }),
  component: TitleScreen,
});
