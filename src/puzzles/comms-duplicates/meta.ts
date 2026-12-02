// Incident #177: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'comms-duplicates',
  number: 177,
  sev: 'SEV-2',
  module: 'Comms',
  stationModule: 'comms',
  title: 'Only the first message reaches Earth',
  failure: 'Messages deduplicated',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:03:30', crewAffected: 'Three of four authors' },
  captions: {
    repaired: 'Every message reaches Earth, once. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Comms will hold, mostly.',
  },
};
