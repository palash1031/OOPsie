// Incident #165: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'cargo-manifest',
  number: 165,
  sev: 'SEV-3',
  module: 'Cargo',
  stationModule: 'cargo',
  title: 'Earth rejects the manifest: “references 4 items, received 0”',
  failure: 'Manifest rejected',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:03:50', crewAffected: 'All six, and the Christmas parcel' },
  captions: {
    repaired: 'The manifests are in. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Stowage will hold, mostly.',
  },
};
