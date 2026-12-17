# Shimu UI kit

`import { Button, … } from '@/ui/kit'` · import `@/ui/styles/index.css` once at boot · mount
`<ToastHost />` and `<FxHost />` once at the app root. Live gallery: `/ui-gallery.html`.

## Components (props in one line; `class?` is accepted everywhere)

- **Button** `variant? primary|secondary|good|warn|ghost, size? lg|md|sm, tone?, icon?, iconRight?, busy?, block?, hud?, sound?, …native button`
- **IconButton** `icon, label (aria), size? sm|md|lg, tone?, count?, dot?, hud?, mono?, sound?` · **NavButton** `icon, label, selected?, count?, dot?, tone?` inside **Dock** `children, label?` · **ActionButton** `icon, label, tone?, pulse?` (round 84 px)
- **Chip** `icon, value, label, tone?, size?, hud?, fxTarget?, onClick?` (counts up) · **LevelChip** `level, progress 0..1, hud?, fxTarget?='xp'` · **Badge** `variant? count|dot|new, count?, max?=99, text?='Nuevo'`
- **Card** `tone?, padding? none|sm|md|lg, hud?, stitched?, enter?` · **Panel** `title, icon?, iconTone?, onClose?, closeLabel?, tabs?, headerExtra?, footer?` (scrolling body)
- **Sheet** `open, onClose, title?, icon?, iconTone?, footer?, size? sm|md|lg, dismissible?=true, hideClose?, initialFocus? (selector), label?` (bottom sheet < 700 px, dialog ≥ 700 px; focus trap, Escape, scrim)
- **ConfirmDialog** `open, title, message?, icon?, iconTone?, confirmLabel?='Sí', cancelLabel?='No, volver', confirmVariant?, confirmIcon?, busy?, onConfirm, onCancel`
- **Tabs** `items {id,label,icon?,count?,dot?,disabled?}[], value, onChange, label, tone?, idBase?` · **Segmented** `options {value,label,icon?}[], value, onChange, label, size? sm|md, block?`
- **ProgressBar** `value, max?=1, tone?, size?, label?, valueText? string|true, milestones? {at,icon?,label?}[], ariaLabel?` · **Ring** `value, max?, size?=72, thickness?=9, tone?, children?`
- **Toggle** `checked, onChange, label, hint?, icon?, disabled?` · **Stepper** `value, onChange, min?, max?, step?, label, format?` · **Slider** `value, onChange, min?, max?, step?, label, iconMin?, iconMax?, format?`
- **TextField** `label, value, onInput, placeholder?, hint?, error?, icon?, type?, inputMode?, maxLength?, showCount?, autoFocus?, onEnter?` · **Select** `label, value|null, options {value,label,icon?,hint?,disabled?}[], onChange, placeholder?, sheetTitle?, hint?, footer?` (opens a Sheet)
- **PinPad** `onComplete(pin) => boolean|void|Promise (false = shake + clear), length?=4, title?, hint?, errorText?, onForgot?, forgotLabel?`
- **toast**`(text | {text, icon?, tone?, duration?, sound?, id?}) → id`, **dismissToast**`(id)`, **ToastHost** `position? top|bottom`
- **rewardBurst**`({from, to?, icon, amount, count?, onArrive?})` / **RewardBurst** component; anchors are a point, an Element or an `fxTarget` key (`'pearl'`, `'star'`, `'xp'`). **confetti**`({origin?, count?})` / **Confetti** `fire (bump to fire), origin?, count?`
- **SpeechBubble** `name, text, tone?, avatar?, speed? (cps), choices? {value,label,icon?,variant?}[], onChoice?, onNext?, onSpeak?, onTyped?` (tap skips typing) · **Coachmark** `open, target (Element|selector), text, title?, placement?, onClose, closeLabel?, dim?`
- **ItemTile** `label, thumb? (url|node), showLabel?, rarity? 1-4, count?, isNew?, locked?, selected?, owned?, price?, priceIcon?, size?, onClick?` · **AvatarFrame** `src?|children, label?, size?, tone?, level?, hud?` · **Hearts** `value 0-5 (fractions ok), max?, size?, label?`
- **QuestCard** `icon, tone?, title, subtitle?, rewards? {icon,amount,label?}[], status? open|pending|done|passed, primaryLabel?='¡Ya lo hice!', primaryIcon?, onPrimary?, secondaryLabel?='Hoy no', onSecondary?, secondaryDisabled?, busy?, compact?, progress?`
- **EmptyState** `icon, title, text?, action?` · **Spinner** `size?, label?, showLabel?` · **HudLayer** `topLeft?, topRight?, bottomCard?, dock?, action?` (safe-area grid, clicks pass through to the world)
- **Icon** `name (IconName; unknown → dot), size?=24, mono?, title?` · `ICON_NAMES`, `isIconName()`
- Sound: components call `uiSound('tap'|'open'|'close'|'toggle'|'error'|'success')`; it does nothing until `setUiSoundHandler(fn)`.
- Helpers: `useCountUp`, `usePresence`, `prefersReducedMotion`, `formatNumber` (es-MX), `cx`.

## Tokens that matter (`src/ui/styles/tokens.css`)
Tones `.tone-{paper,berry,coral,peach,honey,leaf,sky,lilac}` set `--tone-face/lip/soft/ink/on`.
Surfaces `--surface-*`, text `--ink`, `--ink-2`. Radii `--r-*` (cards 20–28). Lip `--lip-*`, shadows
`--shadow-*` (lilac, never black), `--shadow-hud` for anything over the 3D world. Layers `--z-hud`
10 < panel < dialogue < sheet < coach < toast < `--z-fx` 70. Motion `--dur-*`, `--dur-press`,
`--ease-spring`. Safe areas `--safe-*`. Sizes `--tap` (52), `--nav-btn`, `--action-btn`, `--hud-chip-h`.

## Do
- Use `hud` on every piece that floats over the world. Use tones, not raw colours.
- Keep labels short Spanish verbs ("Abrir", "¡Ya lo hice!"); give every IconButton a `label`.
- Use Sheet/ConfirmDialog for questions; toast for light news; RewardBurst toward the chip that grows.

## Don't
- No `window.alert/confirm`, no native `<select>`, no black shadows, dark glass, neon or decorative gradients.
- No text under 17 px for reading, no targets under 52 px, no hard-coded z-index.
- Don't animate without the reduced-motion paths (kit components already handle it).
