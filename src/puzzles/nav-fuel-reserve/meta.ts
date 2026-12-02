// Incident #159: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'nav-fuel-reserve',
  number: 159,
  sev: 'SEV-2',
  module: 'Propulsion & Nav',
  stationModule: 'nav',
  title: 'Helm reports 4010 kg of fuel in a 500 kg tank',
  failure: 'Fuel reading impossible',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:03:00', crewAffected: 'All six, briefly optimistic' },
  captions: {
    repaired: 'Fuel adds up again. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Helm will hold, mostly.',
  },
};
