export const SITE = 'https://joulemark.dev';

/** Keeps the public preview out of search engines while the data is invented. Remove at launch. */
export const PREVIEW: boolean = true;

/** Builds the Support page, its footer link, and the About paragraph. Off until activation. */
export const SUPPORT: boolean = false;

/** Funding providers, shown as plain links. Add real accounts only. */
export const SUPPORT_LINKS: readonly { label: string; href: string }[] = [];
