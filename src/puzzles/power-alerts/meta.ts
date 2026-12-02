// Incident #179: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'power-alerts',
  number: 179,
  sev: 'SEV-3',
  module: 'Power',
  stationModule: 'power',
  title: '“Grid alerts active”, with no alerts',
  failure: 'Phantom alerts',
  page: { reportedBy: 'Eng. Toll', firstSeen: 'T−00:02:15', crewAffected: 'One engineer, locked out' },
  captions: {
    repaired: 'Toll has his breakers back. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Gridline will hold, mostly.',
  },
};
