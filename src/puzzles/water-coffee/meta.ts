// Incident #144: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'water-coffee',
  number: 144,
  sev: 'SEV-3',
  module: 'Water Recycling',
  stationModule: 'water',
  title: 'The coffee machine says the Commander is over his ration',
  failure: 'Dispenser locked',
  page: { reportedBy: 'Cmdr. Ruiz', firstSeen: 'T−00:04:12', crewAffected: 'One, loudly' },
  captions: {
    repaired: 'The coffee is flowing again. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Reclaim will hold, mostly.',
  },
};
