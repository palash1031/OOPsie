// What each of the station's eight modules is, for the info panel the player
// opens by clicking a module after the shift (src/ui/moduleInfo.ts). Edit the
// copy here. Use only the existing cast: Mission Control, Cmdr. Ruiz, Dr. Osei,
// Eng. Toll and Kip. Keep it short, and keep it true on any day: whatever broke
// today comes from the incident, not from here.
import type { Outcome } from './stats';
import type { ModuleKey } from './station3d';

export interface ModuleCopy {
  /** What the module does on Station Localhost. One or two short sentences. */
  does: string;
  /** Who on the crew looks after it. */
  owner: string;
  /** Two numbers, set big: the value, then a few words saying what it counts. */
  stats: [ModuleStat, ModuleStat];
  fact: string;
}

export interface ModuleStat {
  value: string;
  label: string;
}

export const MODULE_COPY: Record<ModuleKey, ModuleCopy> = {
  life: {
    does: 'Keeps the air breathable: scrubs out CO₂, tops up the oxygen and holds the cabin at 21 °C.',
    owner: 'Dr. Osei',
    stats: [{ value: '20.9%', label: 'oxygen in the air' }, { value: '0.04%', label: 'CO₂ on a quiet day' }],
    fact: 'CO₂ ticks up whenever the Commander shouts. Dr. Osei has the graph.',
  },
  water: {
    does: 'Turns sweat, steam and everything else back into drinking water. Best not to ask.',
    owner: 'Eng. Toll',
    stats: [{ value: '93%', label: 'of all water, reused' }, { value: '2,000 L', label: 'in the tanks' }],
    fact: 'Today’s coffee was last week’s coffee. Eng. Toll says that’s fine.',
  },
  nav: {
    does: 'Thrusters and gyros that keep the station in orbit and pointed the right way up.',
    owner: 'Cmdr. Ruiz. Earth plans the burns.',
    stats: [{ value: '408 km', label: 'above Earth' }, { value: '92 min', label: 'per orbit' }],
    fact: 'The crew sees 16 sunrises a day. Kip has a photo of every one.',
  },
  comms: {
    does: 'The station’s only line to Earth. Crew messages and telemetry all go out through the dish.',
    owner: 'Kip, with Mission Control on the line',
    stats: [{ value: '1', label: 'dish' }, { value: '0', label: 'backup dishes' }],
    fact: 'Someone’s birthday message to Mom is still sitting in the drafts.',
  },
  power: {
    does: 'Four solar arrays and the batteries behind them. Every other module runs on this one.',
    owner: 'Eng. Toll',
    stats: [{ value: '4', label: 'solar arrays, A to D' }, { value: '120 kW', label: 'in full sun' }],
    fact: 'Eng. Toll logs every turn of array B. Earth has never asked for the logs.',
  },
  airlock: {
    does: 'The front door. Spacesuits go out, supply ships come in, and the hatches seal behind both.',
    owner: 'Cmdr. Ruiz, who signs off every hatch',
    stats: [{ value: '2', label: 'hatches, one at a time' }, { value: '1', label: 'docking port' }],
    fact: 'Mission Control counts everyone out and back in. Twice.',
  },
  crew: {
    does: 'Bunks, the galley, the gym and the med bay: where the crew sleeps, eats and gets checked over.',
    owner: 'Dr. Osei',
    stats: [{ value: '6', label: 'crew aboard' }, { value: '2 h', label: 'exercise a day, each' }],
    fact: 'Dr. Osei’s weekly vitals: everyone is fine except the Commander.',
  },
  cargo: {
    does: 'Spare parts, food and tools from the supply ships, strapped down so nothing floats away.',
    owner: 'Kip, who keeps the inventory. Mostly.',
    stats: [{ value: '1,204', label: 'items on the manifest' }, { value: '3', label: 'unaccounted for' }],
    fact: 'There’s a spare rubber duck in here. Just in case.',
  },
};

/** A module's health today, as the panel reads it. */
export type ModuleTone = 'nominal' | 'repaired' | 'limping' | 'down';

/** The panel's status chip and its "Today" line, by tone. `n` is the incident number. */
export const STATUS_COPY: Record<ModuleTone, { label: string; today: (n: number) => string }> = {
  nominal: { label: 'Nominal', today: () => 'No incidents. Enjoy it while it lasts.' },
  repaired: { label: 'Repaired today', today: (n) => 'Incident #' + n + '. You shipped the fix.' },
  limping: { label: 'Still limping', today: (n) => 'Incident #' + n + '. Mitigated, not fixed.' },
  down: { label: 'Still broken', today: (n) => 'Incident #' + n + ', closed as won’t fix.' },
};

/** How an incident's outcome leaves the module it hit. */
export const TONE_AFTER: Record<Outcome, ModuleTone> = { clean: 'repaired', fixed: 'repaired', mitigated: 'limping', wontfix: 'down' };
