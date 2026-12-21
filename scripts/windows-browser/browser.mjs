// Runs in Windows, in the folder that has Playwright. Opens one browser that
// draws with the graphics card, for whoever started this, and passes on what
// they say by stdin and stdout. It ends when they go.
import { createRequire } from "node:module"
import net from "node:net"
import path from "node:path"

const folder = process.cwd()
process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(folder, "browsers")
const { chromium } = createRequire(path.join(folder, "package.json"))(
  "playwright",
)

const server = await chromium.launchServer({
  headless: true,
  host: "127.0.0.1",
  port: 0,
  wsPath: "/inn",
  args: ["--use-angle=d3d11", ...process.argv.slice(2)],
})
const socket = net.connect(
  Number(new URL(server.wsEndpoint()).port),
  "127.0.0.1",
)
const stop = async () => {
  await server.close().catch(() => {})
  process.exit(0)
}
process.stdin.pipe(socket).pipe(process.stdout)
for (const end of [process.stdin, process.stdout, socket]) end.on("error", stop)
process.stdin.on("end", stop)
socket.on("close", stop)
