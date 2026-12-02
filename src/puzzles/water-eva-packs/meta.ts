// Incident #184: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'water-eva-packs',
  number: 184,
  sev: 'SEV-2',
  module: 'Water Recycling',
  stationModule: 'water',
  title: 'Toll’s EVA water pack fills with 0 ml',
  failure: 'Packs empty',
  page: { reportedBy: 'Eng. Toll', firstSeen: 'T−00:03:40', crewAffected: 'One, thirsty in a vacuum' },
  captions: {
    repaired: 'EVA packs fill properly. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Reclaim will hold, mostly.',
  },
};
