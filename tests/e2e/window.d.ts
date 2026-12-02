// The dev/e2e test hook the incident page exposes (see src/play/main.ts and RunningPuzzle in src/engine/run.ts).
import type { GradeReport } from '../../src/engine/types';

declare global {
  interface Window {
    __oopsie: {
      ready: boolean;
      booted(): boolean;
      symptomPresent(): boolean;
      mitigated(): boolean;
      openPR(): Promise<void>;
      result(): Promise<GradeReport>;
      session(): {
        startedAt: number;
        practice: boolean;
        rerun: boolean;
        day: string;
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
