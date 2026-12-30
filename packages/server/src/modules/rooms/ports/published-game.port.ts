export interface IPublishedGamePort {
  /** The version of the game that is on the site, or `null` while it is not known. */
  version(): number | null;
  /** Re-reads the site (shared across callers and throttled) and returns the latest known version. */
  refresh(): Promise<number | null>;
}

export const IPublishedGamePort = Symbol('IPublishedGamePort');
