/** Leaving the application for a hosted page and building the URLs it returns to. */
export abstract class ExternalNavigationPort {
  /** The absolute URL of a path of this application. */
  abstract appUrl(path: string): string;
  /** Replaces the current page; throws when the URL is not safe to open. */
  abstract open(url: string): void;
}
