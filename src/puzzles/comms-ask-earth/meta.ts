// Incident #169: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'comms-ask-earth',
  number: 169,
  sev: 'SEV-3',
  module: 'Comms',
  stationModule: 'comms',
  title: '“Ask Earth” loses half of every question',
  failure: 'Search broken',
  page: { reportedBy: 'Cmdr. Ruiz', firstSeen: 'T−00:03:25', crewAffected: 'Two, curious' },
  captions: {
    repaired: 'Ask Earth hears whole questions again. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Comms will hold, mostly.',
  },
};
