export interface IPublishedGamePort {
  /** The version of the game that is on the site, or `null` while it is not known. */
  version(): number | null;
}

export const IPublishedGamePort = Symbol('IPublishedGamePort');
