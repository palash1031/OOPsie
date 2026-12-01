// The dev/e2e test hook the incident page exposes (see src/play/comms-uplink.ts).
import type { GradeReport } from '../../src/engine/types';

declare global {
  interface Window {
    __oopsie: {
      ready: boolean;
      mitigated(): boolean;
      openPR(): Promise<void>;
      result(): Promise<GradeReport>;
      session(): {
        startedAt: number;
        practice: boolean;
        drafts: Record<string, string>;
        edits: Record<string, string>;
        report: GradeReport | null;
      } | null;
      saveFile(file: string, source: string): void;
    };
    station: any;
    duck(): string;
  }
}

export {};
