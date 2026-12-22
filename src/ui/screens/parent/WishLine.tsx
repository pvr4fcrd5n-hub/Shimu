/** "Le hace ilusión: Vestido de Listones (220 perlas)": the child's wishes, where each child is shown to the grown-ups. */
import { wishes } from '../../../core/catalogue';
import type { ProfileId } from '../../../core/types';
import { useSave } from '../../app/context';
import { Icon } from '../../kit';
import { wishLine } from '../boutique/words';

export function WishLine({ pid }: { pid: ProfileId }) {
  const text = useSave((save, env) => wishLine(wishes(save, env, pid)), [pid]);
  return text ? <p class="s-parent__wish"><Icon name="heart" size={22} /><span>Le hace ilusión: <b>{text}</b></span></p> : null;
}
