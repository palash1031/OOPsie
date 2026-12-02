// Incident #147: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'power-load-shed',
  number: 147,
  sev: 'SEV-2',
  module: 'Power',
  stationModule: 'power',
  title: 'Gridline is shedding Life Support to save power',
  failure: 'Shedding life support',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:02:05', crewAffected: 'All six, breathing shallowly' },
  captions: {
    repaired: 'Gridline kept the air on. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Gridline will hold, mostly.',
  },
};
