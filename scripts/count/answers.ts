/*
 * What somebody says who listens to what they are told, where the first answer isn't the best
 * one. What rooms are offered is up to the bot.
 */

/** The answers that are right whenever there are any of them. */
const RIGHT = ["giveBooked", "roomIsReady", "keepRoom"] as const

export const rightAnswer = (choices: readonly string[]): string | undefined =>
  RIGHT.find((each) => choices.includes(each))
