// Incident #181: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'cargo-inventory',
  number: 181,
  sev: 'SEV-3',
  module: 'Cargo',
  stationModule: 'cargo',
  title: 'Stowage’s inventory is empty: Earth says “Gone”',
  failure: 'Inventory offline',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:08:00', crewAffected: 'All six, looking for socks' },
  captions: {
    repaired: 'The inventory is back. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Stowage will hold, mostly.',
  },
};
