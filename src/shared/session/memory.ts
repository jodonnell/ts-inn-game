/** How loud the player wants the music, the first being what it is until they say. */
export const MUSIC_SETTINGS = ["on", "quiet", "off"] as const
export type MusicSetting = (typeof MUSIC_SETTINGS)[number]
