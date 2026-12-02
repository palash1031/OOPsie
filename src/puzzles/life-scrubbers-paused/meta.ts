// Incident #150: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'life-scrubbers-paused',
  number: 150,
  sev: 'SEV-2',
  module: 'Life Support',
  stationModule: 'life',
  title: 'The CO₂ scrubbers are paused for maintenance nobody scheduled',
  failure: 'Scrubbers paused',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:03:45', crewAffected: 'All six, breathing heavily' },
  captions: {
    repaired: 'Atmo is scrubbing again. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Atmo will hold, mostly.',
  },
};
