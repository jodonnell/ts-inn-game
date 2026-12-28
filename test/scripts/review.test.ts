import { describe, expect, it } from "vitest"
import {
  LIMITS,
  readLog,
  review,
  type Entry,
  type FullRun,
} from "@/scripts/github/review"

const NOW = new Date("2027-01-05T12:00:00Z")
const SINCE = "2027-01-01"

const run = (id: number, conclusion = "success"): FullRun => ({
  ...{ id, html_url: `https://github.com/runs/${id}`, conclusion },
  created_at: "2027-01-04T10:00:00Z",
})
const entry = (changes: Partial<Entry> = {}): Entry => ({
  ...{ day: "2027-01-04", run: "1", cause: "bug", hours: 0.2, what: "a door" },
  ...changes,
})
const runs = (passed: number, failed: number) => [
  ...Array.from({ length: passed }, (_, i) => run(100 + i)),
  ...Array.from({ length: failed }, (_, i) => run(1 + i, "failure")),
]
const asksFor = (
  entries: readonly Entry[],
  all: readonly FullRun[] = [],
  now = NOW,
) => review({ log: { since: SINCE, entries }, runs: all, now }).ask

describe("the log of full test runs", () => {
  it("is read from its table, with the day from which it counts", () => {
    const log = readLog(`# Full test runs

Counting since: 2027-01-01

| day | run | cause | hours | what |
| --- | --- | --- | ---: | --- |
| 2027-01-04 | 123 | flaky | 0.5 | the chest |
`)
    expect(log).toEqual({
      since: "2027-01-01",
      entries: [
        entry({ run: "123", cause: "flaky", hours: 0.5, what: "the chest" }),
      ],
    })
  })

  it("isn't read with a mistake in it, which would hide a failure", () => {
    const since = "Counting since: 2027-01-01\n"
    for (const row of [
      "| 2027-01-04 | 123 | dunno | 0.5 | the chest |",
      "| 2027-01-04 | 123 | bug | long | the chest |",
      "| 2027-01-04 | 123 | bug | | the chest |",
      "| 2027-01-04 | 123 | bug |",
    ])
      expect(() => readLog(since + row), row).toThrow()
    expect(() => readLog("")).toThrow()
  })
})

describe("the review of full test runs", () => {
  it("names each failed run that nobody has explained", () => {
    const all = [
      run(1, "failure"),
      run(2, "failure"),
      run(3),
      run(4, "cancelled"),
    ]
    const log = { since: SINCE, entries: [entry({ run: "1" })] }
    const { unexplained } = review({ log, runs: all, now: NOW })
    expect(unexplained.map(({ id }) => id)).toEqual([2])
  })

  it("asks for nothing while failures are few and quickly solved", () => {
    expect(asksFor([entry()], runs(8, 1))).toEqual([])
  })

  it("asks once a bug took long, or all of them together", () => {
    expect(asksFor([entry({ hours: LIMITS.hoursOfOne + 0.1 })])).toHaveLength(1)
    const some = LIMITS.hoursOfOne
    const many = Array.from({ length: LIMITS.hoursOfAll / some + 1 }, () =>
      entry({ hours: some }),
    )
    expect(asksFor(many)).toHaveLength(1)
  })

  it("asks once bugs fail too large a part of the runs, but not of a few", () => {
    const bugs = (count: number) =>
      Array.from({ length: count }, (_, i) => entry({ run: `${i + 1}` }))
    expect(asksFor(bugs(3), runs(3, 3))).toHaveLength(1)
    expect(asksFor(bugs(1), runs(1, 1))).toEqual([])
    const flaky = bugs(3).map((each) => ({ ...each, cause: "flaky" as const }))
    expect(asksFor(flaky, runs(3, 3))).toEqual([])
  })

  it("asks at once when players got a bug", () => {
    expect(asksFor([entry({ cause: "live" })])).toHaveLength(1)
  })

  it("looks back a week, and no further than the last decision", () => {
    const slow = entry({ hours: 100 })
    expect(asksFor([{ ...slow, day: "2026-12-31" }])).toEqual([])
    const later = new Date("2027-01-12T12:00:00Z")
    expect(asksFor([slow], [], later)).toEqual([])
  })

  it("asks for a decision when the trial is over, however it went", () => {
    const after = new Date("2027-01-15T12:00:00Z")
    expect(asksFor([], [], after)).toHaveLength(1)
  })
})
