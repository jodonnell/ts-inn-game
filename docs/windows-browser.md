# Browser tests on a PC with WSL

Linux in WSL draws 3D with the processor, which makes the browser tests slow and
some fail for time. With `E2E_WINDOWS_BROWSER` set, the tests run in WSL as ever,
but in a browser in Windows, which draws with the graphics card. Without it,
nothing changes.

    export E2E_WINDOWS_BROWSER=/mnt/c/Users/<you>/AppData/Local/inn-game-e2e
    npm run test:e2e

On a Ryzen 7 5800X with an RTX 3070 Ti, 2026-12-21, 71 specs on 4 workers took
67 s and passed. With the processor they took 235 s, and 5 failed.

## The folder in Windows

It holds Node, Playwright and its browser, and nothing outside it is needed:

1. Unpack the Windows zip of Node from nodejs.org into it, as `node`.
2. In WSL, in that folder, with the version of `@playwright/test` that
   `package-lock.json` has:

       echo '{"private":true}' > package.json
       ./node/node.exe node/node_modules/npm/bin/npm-cli.js install playwright@1.66.1
       export PLAYWRIGHT_BROWSERS_PATH='C:\Users\<you>\AppData\Local\inn-game-e2e\browsers'
       export WSLENV=PLAYWRIGHT_BROWSERS_PATH
       ./node/node.exe node_modules/playwright/cli.js install chromium

When the project moves to another version of Playwright, do step 2 again.
