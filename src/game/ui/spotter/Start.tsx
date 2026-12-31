import { useRef, useState, type ReactNode } from "react"
import "@/src/shared/ui/ui.css"
import "./start.css"

/* What there is before the game: the first page, and what is shown while the two aren't both there. */

export type StartLinks = Readonly<{
  alone: string
  here: string
  walk: string
}>

/** Over the diner at night, with one of them before it in the light of the drone. */
const Page = ({ children }: Readonly<{ children: ReactNode }>) => (
  <main className="ui spotter-start">
    <div className="column">{children}</div>
  </main>
)

type Key = readonly [key: string, does: string]
const WALKS: readonly Key[] = [
  ...([
    ["WASD", "walk"],
    ["Shift", "run"],
  ] as const),
  ...([
    ["E", "search"],
    ["Mouse", "aim, shoot"],
  ] as const),
]
const FLIES: readonly Key[] = [
  ...([
    ["WASD", "fly"],
    ["Space", "up"],
  ] as const),
  ...([
    ["Shift", "down"],
    ["E", "search, make noise"],
  ] as const),
]

const Role = ({
  name,
  keys,
  children,
}: Readonly<{ name: string; keys: readonly Key[]; children: string }>) => (
  <section aria-label={name}>
    <h2>{name}</h2>
    <p>{children}</p>
    <p className="keys">
      {keys.map(([key, does]) => (
        <span key={key}>
          <kbd>{key}</kbd> {does}
        </span>
      ))}
    </p>
  </section>
)

/** The focus is there from the start, for the keyboard. */
const First = ({
  href,
  children,
}: Readonly<Record<"href" | "children", string>>) => (
  <a className="first" href={href} ref={(link) => link?.focus()}>
    {children}
  </a>
)

export const Start = ({ links }: Readonly<{ links: StartLinks }>) => (
  <Page>
    <h1>
      One walks.
      <br />
      One flies.
    </h1>
    <p>
      Four people live in a diner. Every evening they ask you two for things
      from outside.
    </p>
    <div className="roles">
      <Role name="One walks" keys={WALKS}>
        Goes outside in the dark and brings back what they need.
      </Role>
      <Role name="One flies" keys={FLIES}>
        Flies a drone, spots danger and warns the other.
      </Role>
    </div>
    <p className="call">Get on a call first. You have to talk to each other.</p>
    <nav>
      <First href={links.walk}>Play together</First>
      <a href={links.alone}>Play alone, with a helper</a>
      <a className="other" href={links.here}>
        Two windows, one computer
      </a>
    </nav>
  </Page>
)

export const NOTES = [
  ...(["waiting", "knocking", "lost"] as const),
  ...(["taken", "otherVersion", "undrawn"] as const),
] as const
export type NoteId = (typeof NOTES)[number]

const textsOf = (
  friend: string,
): Readonly<Record<NoteId, readonly [title: string, text: string]>> => ({
  waiting: [
    `Waiting for ${friend}`,
    "Send this link and leave this page open. The game starts as soon as it is opened.",
  ],
  knocking: [
    `Waiting for ${friend}`,
    `Leave this page open. The game starts when ${friend} opens it too.`,
  ],
  lost: [
    "Connection lost",
    `The game goes on by itself when ${friend} is back.`,
  ],
  taken: [
    "This game is already open",
    "You have it open in another window. Play there, or close it and try again.",
  ],
  otherVersion: [
    "You have different versions",
    "Both of you: reload the page, and the game starts.",
  ],
  undrawn: [
    "This browser can't run the game",
    "It needs WebGL. Try another browser.",
  ],
})
/** Where the page anew may be of help. */
const TRIES: readonly NoteId[] = [
  ...(["knocking", "lost", "taken", "otherVersion"] as const),
]

/** The link for the friend: one press copies it. */
const Invite = ({ link }: Readonly<{ link: string }>) => {
  const field = useRef<HTMLInputElement>(null)
  const [isCopied, setCopied] = useState<boolean | null>(null)
  const copy = async () => {
    field.current?.select()
    try {
      // Without https there is no clipboard.
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }
  return (
    <>
      <div className="invite">
        <input
          {...{ ref: field, readOnly: true, value: link }}
          aria-label="The link for the other player"
          onFocus={({ target }) => target.select()}
        />
        <button
          type="button"
          className="first"
          ref={(button) => {
            if (isCopied === null) button?.focus()
          }}
          onClick={() => void copy()}
        >
          Copy the link
        </button>
      </div>
      <p className="copied" role="status">
        {isCopied === true && "Copied. Now send it to them."}
        {isCopied === false && "Copy it with Ctrl or Cmd and C."}
      </p>
    </>
  )
}

export const Note = ({
  note,
  link,
  alone,
  first,
  friend,
}: Readonly<{
  note: NoteId
  /** What the other one is called. */
  friend: string
  /** What the friend opens. */
  link?: string
  /** The same with a helper in their place. */
  alone?: string
  /** The first page. */
  first: string
}>) => (
  <Page>
    <h1 className="small">{textsOf(friend)[note][0]}</h1>
    <p>{textsOf(friend)[note][1]}</p>
    {link && <Invite link={link} />}
    <nav>
      {TRIES.includes(note) && (
        <button
          type="button"
          className="first"
          ref={(button) => button?.focus()}
          onClick={() => window.location.reload()}
        >
          Try again
        </button>
      )}
      {link && (
        <a href={link} target="_blank" rel="noreferrer">
          Open it here, in a second window
        </a>
      )}
      {alone && <a href={alone}>Play with a helper instead</a>}
      <a className="other" href={first}>
        Back to the start
      </a>
    </nav>
  </Page>
)
