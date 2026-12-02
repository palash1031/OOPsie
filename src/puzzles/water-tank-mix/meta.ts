// Incident #152: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'water-tank-mix',
  number: 152,
  sev: 'SEV-2',
  module: 'Water Recycling',
  stationModule: 'water',
  title: 'Water is locked: “tank fractions don’t add up”',
  failure: 'Calibration failed',
  page: { reportedBy: 'Dr. Osei', firstSeen: 'T−00:04:40', crewAffected: 'All six, thirsty' },
  captions: {
    repaired: 'The tanks add up again. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Reclaim will hold, mostly.',
  },
};
