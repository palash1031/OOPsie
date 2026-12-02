// Incident #161: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'comms-outbox',
  number: 161,
  sev: 'SEV-3',
  module: 'Comms',
  stationModule: 'comms',
  title: 'Two messages are stuck on “Encoding failed”',
  failure: 'Encoding failed',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:04:00', crewAffected: 'Two, emotionally' },
  captions: {
    repaired: 'Every message is packed and sent. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Comms will hold, mostly.',
  },
};
