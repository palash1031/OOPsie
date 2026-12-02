// Incident #185: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'cargo-pick-list',
  number: 185,
  sev: 'SEV-3',
  module: 'Cargo',
  stationModule: 'cargo',
  title: 'The pick list can’t find a single bin',
  failure: 'Pick list broken',
  page: { reportedBy: 'Kip (intern)', firstSeen: 'T−00:02:35', crewAffected: 'All six, and three bins' },
  captions: {
    repaired: 'Every pick has its bin. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Stowage will hold, mostly.',
  },
};
