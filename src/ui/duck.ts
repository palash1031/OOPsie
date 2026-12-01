// The rubber duck. It floats in zero-G for no reason, and gives hints when asked.
//
// The beak is two mandibles hinged at the head, with the inside of the mouth
// behind them, so the duck can talk, quack and yell. All of the motion is CSS
// (the "Duck rig" block in theme.css), keyed off the mood on the <svg> and the
// .talking / .quack classes on the sprite that holds it. This file draws the
// parts and, for speech, sets those classes for as long as the line takes.
import { raw, reducedMotion, type Raw } from './dom';

export type DuckMood = 'calm' | 'panic' | 'happy';

const BODY =
  '<path d="M10 60C6 44 14 34 24 40C32 45 38 50 52 50L84 50C102 50 112 62 110 75C108 90 92 98 70 98L42 98C22 98 9 84 10 60Z" fill="#FFD23F"/>' +
  '<path d="M13 76C21 91 33 98 42 98L70 98C90 98 104 91 108 80C96 88 80 90 62 90C42 90 24 86 13 76Z" fill="#E9B214"/>' +
  '<path d="M42 66C50 58 68 60 74 69C68 80 52 81 42 74Z" fill="#F2C023"/>';

const HEAD = '<circle cx="78" cy="36" r="22" fill="#FFD23F"/>';

const EYES: Record<DuckMood, string> = {
  calm: '<circle cx="85" cy="30" r="3.6" fill="#1A1300"/><circle cx="86.3" cy="28.7" r="1.2" fill="#FFFFFF"/>',
  panic:
    '<circle cx="85" cy="29" r="5.4" fill="#FFFFFF"/><circle cx="86.4" cy="29.4" r="2.6" fill="#1A1300"/>' +
    '<path d="M78.5 20.5L90.5 18" stroke="#1A1300" stroke-width="2.4" stroke-linecap="round" fill="none"/>' +
    '<path d="M66 18c-3 4-3 7 0 8s4-3 0-8z" fill="#6FD3FF"/><path d="M60 30c-2.4 3-2.4 5.6 0 6.4s3.2-2.4 0-6.4z" fill="#6FD3FF"/>',
  happy: '<path d="M80 31c2-3 6-3 8 0" stroke="#1A1300" stroke-width="3" stroke-linecap="round" fill="none"/>',
};

// The hinge is at (95, 40.4). Each part is drawn so its fill box has the hinge
// on a corner or edge, which is where theme.css puts its transform-origin.
// Closed, the upper and lower mandibles meet on the line y = 40.4 and hide the
// mouth, which is drawn fully open and squashed flat onto that line.
const BEAK =
  '<g class="duck-mouth">' +
  '<path d="M94 40.4L110.4 36Q112.6 43 107.8 50Z" fill="#5A1724"/>' +
  '<path d="M98 43.2Q103 40 107.5 46Q103 48 98 44.6Z" fill="#FF6F86"/>' +
  '</g>' +
  '<path class="duck-lower" d="M95 40.4L113 40.4C110.5 44.8 103.5 47 95 46.2Z" fill="#E8702A"/>' +
  '<g class="duck-upper">' +
  '<path d="M95 33.6C102.5 30.8 109.5 33 113 40.4L95 40.4Z" fill="#FF8A3D"/>' +
  '<path d="M101.5 35.2h2.6" stroke="#B9531D" stroke-width="1.4" stroke-linecap="round"/>' +
  '</g>';

const HELMET =
  '<circle cx="78" cy="36" r="36" fill="#6FD3FF" fill-opacity="0.07" stroke="#9FE1FF" stroke-opacity="0.6" stroke-width="2.5"/>' +
  '<path d="M54 14C59 7 67 3 75 2" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="3" stroke-linecap="round" fill="none"/>';

// Extras that only one mood draws: shout lines and a "!" when it yells,
// sparkles when it quacks.
const EXTRAS: Record<DuckMood, string> = {
  calm: '',
  panic:
    '<g class="duck-shout" stroke="#FFE9A8" stroke-width="2.8" stroke-linecap="round">' +
    '<path d="M117 31L124.5 25.5"/><path d="M118.5 40.4H127"/><path d="M117 49.8L124.5 55.3"/>' +
    '<path d="M119.5 0.5L120.5 11.5" stroke="#FF6B6B" stroke-width="3.6"/><circle cx="121" cy="17" r="2" fill="#FF6B6B" stroke="none"/>' +
    '</g>',
  happy:
    '<g class="duck-cheer" fill="#FFF3C4">' +
    '<path d="M117 15.5L118.2 18.8L121.5 20L118.2 21.2L117 24.5L115.8 21.2L112.5 20L115.8 18.8Z"/>' +
    '<path d="M123.5 30L124.3 32.2L126.5 33L124.3 33.8L123.5 36L122.7 33.8L120.5 33L122.7 32.2Z"/>' +
    '<path d="M110 0.5L110.8 2.7L113 3.5L110.8 4.3L110 6.5L109.2 4.3L107 3.5L109.2 2.7Z"/>' +
    '</g>',
};

export const duckSvg = (mood: DuckMood = 'calm'): Raw =>
  raw(
    '<svg class="duck" data-mood="' + mood + '" viewBox="-4 -4 132 108" width="100%" height="100%" aria-hidden="true">' +
      '<g class="duck-rig">' +
      BODY +
      '<g class="duck-head">' + HEAD + '<g class="duck-eyes">' + EYES[mood] + '</g>' + BEAK + '</g>' +
      HELMET +
      EXTRAS[mood] +
      '</g>' +
      '</svg>',
  );

// Speech timing. One beat is four syllables of beak (the duck-talk keyframes);
// the line types out at CHAR_MS a character, squeezed so even a long hint is
// done in MAX_TYPE_MS. A happy line opens with a quack first.
const TALK_BEAT_MS = 560;
const CHAR_MS = 28;
const MAX_TYPE_MS = 3600;
const QUACK_MS = 600;

const talkTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

/**
 * Puts `text` in `line` and has the duck in `sprite` say it: the line types
 * out while the beak flaps (a quack first when happy), then the beak closes.
 * `sprite` holds the duckSvg; it has .talking (and .quack) while it speaks.
 * With reduced motion, or `still` (restoring a line already said), the text
 * just appears.
 */
export function speak(sprite: HTMLElement, line: HTMLElement, text: string, mood: DuckMood, still = false): void {
  clearTimeout(talkTimers.get(sprite));
  sprite.classList.remove('talking', 'quack');
  const chars = [...text];
  if (still || !chars.length || reducedMotion()) {
    line.textContent = text;
    return;
  }
  // Typing starts at once (a happy line opens on "Quack!" as the beak quacks); the flapping takes over after the quack.
  const lead = mood === 'happy' ? QUACK_MS : 0;
  const step = Math.min(CHAR_MS, MAX_TYPE_MS / chars.length);
  line.replaceChildren(
    ...chars.map((char, i) => {
      const span = document.createElement('span');
      span.className = 'typed';
      span.textContent = char;
      span.style.animationDelay = Math.round(i * step) + 'ms';
      return span;
    }),
  );
  const beats = Math.max(1, Math.ceil((chars.length * step - lead) / TALK_BEAT_MS)); // flap until the last character is out
  sprite.style.setProperty('--talk-beat', TALK_BEAT_MS + 'ms');
  sprite.style.setProperty('--talk-beats', String(beats));
  sprite.style.setProperty('--talk-delay', lead + 'ms');
  sprite.classList.add('talking');
  if (mood === 'happy') sprite.classList.add('quack');
  talkTimers.set(
    sprite,
    setTimeout(() => sprite.classList.remove('talking', 'quack'), lead + beats * TALK_BEAT_MS),
  );
}
