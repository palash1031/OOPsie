// Incident #182: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'life-frozen-gauge',
  number: 182,
  sev: 'SEV-3',
  module: 'Life Support',
  stationModule: 'life',
  title: 'The O₂ gauge is stuck at 19.2%',
  failure: 'Gauge frozen',
  page: { reportedBy: 'Cmdr. Ruiz', firstSeen: 'T−00:06:00', crewAffected: 'All six, fine, allegedly' },
  captions: {
    repaired: 'The gauges move again. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Atmo will hold, mostly.',
  },
};
