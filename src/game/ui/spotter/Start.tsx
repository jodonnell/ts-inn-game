import { useRef, useState, type ReactNode } from "react"
import "@/src/ui/ui.css"
import "./start.css"

/* What there is before the game: the first page, and what is shown while the two aren't both there. */

export type StartLinks = Readonly<{
  alone: string
  here: string
  walk: string
  inn: string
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
      Four people live in a diner. Each night they ask you two for things that
      are out there.
    </p>
    <div className="roles">
      <Role name="One walks" keys={WALKS}>
        Goes out in the dark and brings it home.
      </Role>
      <Role name="One flies" keys={FLIES}>
        Has a drone, sees what is coming, and says so.
      </Role>
    </div>
    <p className="call">Call each other first. You have to talk.</p>
    <nav>
      <First href={links.walk}>Play with a friend</First>
      <a href={links.alone}>Play alone, with a helper</a>
      <a className="other" href={links.here}>
        Two windows, one computer
      </a>
      <a className="other" href={links.inn}>
        The inn
      </a>
    </nav>
  </Page>
)

export const NOTES = [
  ...(["waiting", "knocking", "lost"] as const),
  ...(["taken", "otherVersion", "undrawn"] as const),
] as const
export type NoteId = (typeof NOTES)[number]

const TEXTS: Readonly<Record<NoteId, readonly [title: string, text: string]>> =
  {
    waiting: [
      "Your friend isn't here yet",
      "Send them this link, and leave this page open. It begins when they open it.",
    ],
    knocking: [
      "Nobody is in the diner yet",
      "Leave this page open. It begins when your friend has theirs open.",
    ],
    lost: [
      "The line is dead",
      "It goes on by itself if your friend comes back.",
    ],
    taken: [
      "Somebody sits here already",
      "This link is open in another window. Play there, or close it and try again.",
    ],
    otherVersion: [
      "One of you has an old page",
      "Reload it, both of you, and it begins.",
    ],
    undrawn: [
      "This browser can't draw it",
      "It needs WebGL. Another browser may have it.",
    ],
  }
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
          aria-label="The link for your friend"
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
}: Readonly<{
  note: NoteId
  /** What the friend opens. */
  link?: string
  /** The same with a helper in their place. */
  alone?: string
  /** The first page. */
  first: string
}>) => (
  <Page>
    <h1 className="small">{TEXTS[note][0]}</h1>
    <p>{TEXTS[note][1]}</p>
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
        To the first page
      </a>
    </nav>
  </Page>
)
