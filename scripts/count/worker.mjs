/* Plays the games that run.mjs gives it, one after another. */
import process from "node:process"

const { PLAYS } = await import(process.argv[2])
process.on("message", ({ at, kind, spec }) =>
  process.send({ at, game: PLAYS[kind](spec) }),
)
