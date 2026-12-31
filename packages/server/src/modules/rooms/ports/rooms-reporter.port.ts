export interface IRoomsReporterPort {
  readonly enabled: boolean;
  report(active: number): Promise<void>;
}

export const IRoomsReporterPort = Symbol('IRoomsReporterPort');
