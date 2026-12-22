/** The story on top of the Aventuras in Mi día: what comes now, and the way to it. */
import { campaignNow } from '../../../core/selectors';
import { useApp, useProfileId, useSave } from '../../app/context';
import { Button, Icon } from '../../kit';
import { Rainbow } from './Rainbow';
import { goStory } from './go';
import './storycard.css';

export function StoryCard() {
  const app = useApp();
  const pid = useProfileId();
  const now = useSave((s, env) => (pid ? campaignNow(s, env, pid) : null), [pid]);
  if (!now) return null;
  const going = now.state === 'going';
  const text = going ? (now.scene ? '¡La historia sigue!' : now.todo)
    : now.state === 'ready' ? (now.chapter ? '¡Se abrió un capítulo nuevo!' : 'El Faro amaneció sin colores. ¿Quién se los llevó?')
    : now.state === 'over' ? 'Bruma y Ultravioleta viven en el Faro. ¡Salúdalas!'
    : now.state === 'light' ? 'Haz tus tareas y se abre el siguiente capítulo.' : 'El siguiente capítulo pasa en otra isla.';
  return (
    <section class="t-story" data-state={now.state} aria-label="El secreto del Faro">
      <Rainbow lamp={now.lamp} hidden={now.hidden} faces={false} class="t-story__bow" />
      <div class="t-story__text">
        <small>El secreto del Faro{going && ` · ${now.title}`}</small>
        <b>{text}</b>
        {going && !now.scene && now.need > 1 && <span>{now.have} de {now.need}</span>}
      </div>
      <div class="t-story__act">
        {going && <Button variant="primary" icon="explore" onClick={() => goStory(app)}>¡Vamos!</Button>}
        <Button variant={going ? 'secondary' : 'primary'} icon={going ? undefined : 'book'} onClick={() => app.ui.open('story', {})} aria-label="Abrir el cuaderno del Faro">Cuaderno</Button>
      </div>
      <Icon name="sparkle" size={26} class="t-story__spark" />
    </section>
  );
}
