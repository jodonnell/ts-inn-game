/** Long enough for any browser to have taken it by then. */
const KEEPS_MS = 60_000

/** Has the browser save this text as a file. Whether it does, it doesn't tell. */
export const download = (name: string, text: string) => {
  const address = URL.createObjectURL(new Blob([text], { type: "text/plain" }))
  const link = document.createElement("a")
  link.href = address
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(address), KEEPS_MS)
}
