// Incident #161: Two messages are stuck on "Encoding failed".
// Cause: in deep-space packet mode, station.comms.pack(text) returns btoa(text).
// btoa only takes characters up to U+00FF, so it throws on the Commander's
// coffee cups and Kip's cake, and the crew status line's satellite. Telemetry
// already packs with btoa(this.utf8(text)), in the same file.
// Principal fix: btoa(this.utf8(text)) in pack.
import type { PuzzleManifest, TestContext } from '../../engine/types';
import { meta } from './meta';

// The station app is plain scripts on window; typed loosely on purpose.
const station = () => (window as any).station;

/** Polls Earth's log for up to 2 s: Ground Link sends its packets one after another as it boots. */
async function eventually(ctx: TestContext, found: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    if (await found()) return true;
    await ctx.wait(200);
  }
  return false;
}

const RUIZ = 'COFFEE FILTERS ☕☕☕ STATUS??';
const KIP = 'happy birthday mom 🎂 (properly this time)';

export const manifest: PuzzleManifest = {
  ...meta,
  folder: 'comms-outbox',
  scripts: ['config.js', 'comms.js', 'ui.js', 'boot.js'],
  stylesheets: ['station.css'],
  app: { name: 'Ground Link', rootId: 'ground-link', comment: 'Ground Link v5. Deep-space packet mode: please keep feelings brief.' },
  // Ground Link warns about every message, status line or reading it can't send.
  clues: [{ level: 'warn', text: /^comms › / }],

  seedStorage: {
    'comms.mode': JSON.stringify({ packets: true }),
    'comms.drafts': JSON.stringify([{ to: 'Earth', text: 'Happy birthday, Mom' }]),
    'crew.prefs': JSON.stringify({ units: 'metric', alarmVolume: 7 }),
    'ui.theme': 'dark',
  },

  fixSites: ['fn:station.comms.pack'],
  referenceFixSize: 5,
  reference: {
    headline: 'The Principal fix was one call to utf8',
    where: 'comms.js › station.comms.pack',
    diff: [
      { kind: '-', text: '    return btoa(text);' },
      { kind: '+', text: '    return btoa(this.utf8(text));' },
    ],
    explanation:
      'btoa takes one byte per character, so it only accepts characters up to 255, and an emoji is far above that. ' +
      'Telemetry already turned its text into UTF-8 bytes first with utf8, which is why CO₂ went through and the coffee cups didn’t. ' +
      'Doing the same in pack sends the messages and the crew status line with their emoji intact. Stripping the emoji gets the messages out, without the feelings.',
  },

  healed: 'Every message is packed and sent.',
  prTitle: 'fix(comms): pack messages as UTF-8',
  reviewOpener: 'The coffee cups and the cake made it to Earth intact.',
  trail: [
    { tool: 'Elements', title: 'Symptom', detail: 'Ruiz’s and Kip’s messages say Encoding failed; Osei’s and Toll’s are delivered', sites: [] },
    {
      tool: 'Console',
      title: 'First clue',
      detail: "comms › encoding failed for msg-ruiz-1611: Failed to execute 'btoa' on 'Window': The string to be encoded contains characters outside of the Latin1 range.",
      sites: ['fn:station.comms.flush', 'fn:station.comms.setStatus'],
    },
    {
      tool: 'Sources',
      title: 'Root cause',
      detail: 'pack hands the text straight to btoa; telemetry runs it through utf8 first, a few lines down',
      sites: ['fn:station.comms.pack'],
      principal: true,
    },
  ],
  duck: {
    intro: 'Quack. Mission Control is already talking in the Console. Ground Link’s code is in Sources.',
    healed: 'Quack! Lights are back. Was that the cause, or just the symptom?',
  },

  booted() {
    const messages = [...document.querySelectorAll<HTMLElement>('#ground-link .msg')];
    return messages.length >= 4 && messages.every((message) => !['queued', 'sending'].includes(message.dataset.msgState ?? ''));
  },

  symptomPresent() {
    const messages = [...document.querySelectorAll<HTMLElement>('#ground-link .msg')];
    return messages.length < 4 || messages.some((message) => message.dataset.msgState !== 'delivered');
  },

  hiddenTests: [
    {
      name: 'Ruiz’s and Kip’s messages arrive with their emoji',
      run: (ctx) =>
        eventually(ctx, async () => {
          const packets = await ctx.ground('packet');
          const arrived = (id: string, text: string) => packets.some((entry) => entry.id === id && entry.data?.text === text);
          return arrived('msg-ruiz-1611', RUIZ) && arrived('msg-kip-1614', KIP);
        }),
    },
    {
      name: 'The crew status line reaches Earth',
      run: (ctx) => eventually(ctx, async () => (await ctx.ground('status')).some((entry) => entry.data?.text === '🛰️ on break')),
    },
    {
      name: 'A new message with an emoji sends',
      async run(ctx) {
        const id = ctx.uid('msg');
        try {
          station().comms.queue({ id, from: 'Mission Control', time: '16:20', text: 'Radio check 📡' });
          await station().comms.flush();
        } catch {
          // the ground station's log decides, not the client
        }
        return (await ctx.ground('packet')).some((entry) => entry.id === id);
      },
    },
  ],

  hints: [
    { text: 'Quack. Two messages go and two don’t. What do the stuck ones have that the others don’t?' },
    { text: 'Quack. Read the encoding warnings in the Console and follow the link.', show: { panel: 'console' } },
    {
      text:
        "Quack. Let’s read it. Failed to execute 'btoa' on 'Window': The string to be encoded contains characters outside of the Latin1 range. " +
        'btoa only takes characters with codes up to 255, and the coffee cup and the cake are emoji, far above that.',
      show: { panel: 'console' },
    },
    {
      text: 'Quack. Telemetry packs CO₂, whose little 2 is far above 255 too, just fine. See how it prepares text before btoa.',
      show: { panel: 'sources', file: 'comms.js', fn: 'station.comms.utf8' },
    },
    {
      text:
        'Quack. station.comms.pack in comms.js passes the text straight to btoa. Run it through station.comms.utf8 first, as telemetry does. ' +
        'The status line uses pack too.',
      show: { panel: 'sources', file: 'comms.js', fn: 'station.comms.pack' },
    },
  ],

  story: [
    { afterMs: 1200, who: 'MCC 16:15:02', color: '#6FD3FF', text: 'Localhost, Mission Control. Receiving two of four messages. The missing ones may contain feelings.' },
    { afterMs: 4800, who: 'CMDR RUIZ 16:15:31', color: '#FF8A8A', text: 'MY MESSAGE HAS THREE COFFEE CUPS IN IT. THEY ARE IMPORTANT', shout: true },
    { afterMs: 10400, who: 'kip 16:15:58', color: '#C3B1FF', text: 'mom replied to the birthday message. i sent back a cake emoji. now its stuck' },
  ],

  verify: {
    reference: {
      name: 'Pack the text as UTF-8, as telemetry does',
      actions: [{ edit: 'comms.js', find: 'return btoa(text);', replace: 'return btoa(this.utf8(text));' }],
      expect: 'clean',
      sites: ['fn:station.comms.pack'],
    },
    clean: [
      {
        name: 'Pack the text as UTF-8 with encodeURIComponent and unescape',
        actions: [{ edit: 'comms.js', find: 'return btoa(text);', replace: 'return btoa(unescape(encodeURIComponent(text)));' }],
        expect: 'clean',
        sites: ['fn:station.comms.pack'],
      },
      {
        name: 'Pack messages with the telemetry packer',
        actions: [{ edit: 'comms.js', find: 'return btoa(text);', replace: 'return this.packTelemetry(text);' }],
        expect: 'clean',
        sites: ['fn:station.comms.pack'],
      },
    ],
    tempting: {
      name: 'Strip what btoa can’t take before packing',
      actions: [
        {
          edit: 'comms.js',
          find: '        data = this.pack(message.text);',
          replace: "        data = this.pack(message.text.replace(/[^\\x00-\\xFF]/g, ''));",
        },
      ],
      expect: 'mitigated',
      failed: ['Ruiz’s and Kip’s messages arrive with their emoji', 'The crew status line reaches Earth'],
    },
    heavy: {
      name: 'Pack as UTF-8, and swallow encoding errors in flush',
      actions: [
        { edit: 'comms.js', find: 'return btoa(text);', replace: 'return btoa(this.utf8(text));' },
        {
          edit: 'comms.js',
          find:
            "      } catch (error) {\n        message.state = 'unencodable';\n" +
            "        console.warn('comms › encoding failed for ' + message.id + ': ' + error.message);\n        continue;\n      }",
          replace: '      } catch (error) {}',
        },
      ],
      expect: 'fixed',
      sites: ['fn:station.comms.flush', 'fn:station.comms.pack'],
      reasons: [/downstream/, /hides errors/, /^Fix is \d+ tokens/],
    },
  },
};
