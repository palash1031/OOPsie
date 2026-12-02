// Incident #173: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'cargo-scanner',
  number: 173,
  sev: 'SEV-3',
  module: 'Cargo',
  stationModule: 'cargo',
  title: 'The barcode scanner can’t find any bin',
  failure: 'Scanner lookups failing',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:02:00', crewAffected: 'All six, one hungover' },
  captions: {
    repaired: 'Every scan finds its bin. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Stowage will hold, mostly.',
  },
};
