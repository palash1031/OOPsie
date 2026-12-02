// Incident #142, the launch incident: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'comms-uplink',
  number: 142,
  // The launch day. Every later incident airs on the day its number falls on.
  date: '2026-12-01',
  sev: 'SEV-2',
  module: 'Comms',
  stationModule: 'comms',
  title: 'Messages to Earth are stuck on “Sending…”',
  failure: 'Uplink lost',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:03:10', crewAffected: 'All six, one very upset' },
  captions: {
    repaired: 'Comms is back. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Comms will hold, mostly.',
  },
};
