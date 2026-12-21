// Runs in WSL. Gives each worker of the browser tests a browser in Windows.
// They talk through a pipe, so that no port of Windows is open to others.
//
//   node bridge.mjs <port> <folder in Windows, as WSL sees it> [browser flags]
import { execFileSync, spawn } from "node:child_process"
import net from "node:net"
import path from "node:path"

const [port, folder, ...flags] = process.argv.slice(2)
const script = execFileSync(
  "wslpath",
  ["-w", path.join(import.meta.dirname, "browser.mjs")],
  { encoding: "utf8" },
).trim()

net
  .createServer((socket) => {
    const browser = spawn(
      path.join(folder, "node/node.exe"),
      [script, ...flags],
      { cwd: folder, stdio: ["pipe", "pipe", "inherit"] },
    )
    socket.pipe(browser.stdin)
    browser.stdout.pipe(socket)
    // Either side may go first: the other then ends as well.
    socket.on("error", () => {})
    browser.stdin.on("error", () => {})
    browser.on("error", (error) => {
      console.error(error.message)
      socket.destroy()
    })
    browser.on("exit", () => socket.destroy())
    socket.on("close", () => browser.stdin.end())
  })
  .listen(Number(port), "127.0.0.1")
