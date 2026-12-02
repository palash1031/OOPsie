// Incident #148: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'cargo-resupply',
  number: 148,
  sev: 'SEV-3',
  module: 'Cargo',
  stationModule: 'cargo',
  title: 'The resupply order bounces back from Earth',
  failure: 'Order rejected',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:03:20', crewAffected: 'All six, one without coffee filters' },
  captions: {
    repaired: 'Stowage is shipping again. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Stowage will hold, mostly.',
  },
};
