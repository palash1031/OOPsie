// The crew talks to the player in the DevTools console.
import type { StoryLine } from './types';

export function tellStory(lines: StoryLine[], log: (...args: unknown[]) => void): void {
  log(
    '%cOOPsie%c  Station Localhost on-call console. Stuck? Type duck() and explain yourself.',
    'font: 700 28px system-ui, sans-serif; color: #FFD23F',
    'color: #A3ADC2',
  );
  for (const line of lines) {
    setTimeout(() => {
      log(
        '%c[' + line.who + ']%c ' + line.text,
        'color: ' + line.color + '; font-weight: 600',
        line.shout ? 'font-weight: 700' : '',
      );
    }, line.afterMs);
  }
}
