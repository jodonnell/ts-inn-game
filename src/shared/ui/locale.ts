/* The languages that the game is in. */

export const LOCALES = ["en", "es"] as const
export type Locale = (typeof LOCALES)[number]

/** The language to use for one like "es-MX": Spanish, or English for the rest. */
export const localeOf = (language: string | null | undefined): Locale =>
  language?.split("-")[0] === "es" ? "es" : "en"
