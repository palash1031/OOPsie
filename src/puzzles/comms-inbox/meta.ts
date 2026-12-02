// Incident #153: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'comms-inbox',
  number: 153,
  sev: 'SEV-3',
  module: 'Comms',
  stationModule: 'comms',
  title: 'Earth’s messages stay unread, and receipts keep failing',
  failure: 'Receipts failing',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:02:55', crewAffected: 'All six, and Kip’s mom' },
  captions: {
    repaired: 'Earth’s messages are read, once each. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Comms will hold, mostly.',
  },
};
