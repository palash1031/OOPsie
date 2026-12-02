// Incident #157: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'cargo-order-lookup',
  number: 157,
  sev: 'SEV-3',
  module: 'Cargo',
  stationModule: 'cargo',
  title: 'Earth can’t find the Commander’s coffee filter order',
  failure: 'Order not found',
  page: { reportedBy: 'Cmdr. Ruiz', firstSeen: 'T−00:07:30', crewAffected: 'One, uncaffeinated' },
  captions: {
    repaired: 'Earth found the order. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Stowage will hold, mostly.',
  },
};
