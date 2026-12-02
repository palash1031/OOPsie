// Incident #192: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'airlock-hatch-command',
  number: 192,
  sev: 'SEV-2',
  module: 'Airlock & Docking',
  stationModule: 'airlock',
  title: 'Hatch commands are refused: “Method Not Allowed”',
  failure: 'Hatch commands refused',
  page: { reportedBy: 'Eng. Toll', firstSeen: 'T−00:02:25', crewAffected: 'Two, between hatches' },
  captions: {
    repaired: 'Hatch B closes on command. Every module is green until the next page.',
    mitigated: 'The bug is still in there. The airlock will hold, mostly.',
  },
};
