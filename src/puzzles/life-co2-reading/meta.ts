// Incident #158: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'life-co2-reading',
  number: 158,
  sev: 'SEV-3',
  module: 'Life Support',
  stationModule: 'life',
  title: 'The CO₂ reading says NaN%',
  failure: 'CO₂ unknown',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:02:20', crewAffected: 'All six, statistically' },
  captions: {
    repaired: 'Atmo can count again. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Atmo will hold, mostly.',
  },
};
