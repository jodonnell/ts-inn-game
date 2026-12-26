import { dirname, join, relative, resolve, sep } from "node:path"
import js from "@eslint/js"
import globals from "globals"
import reactHooks from "eslint-plugin-react-hooks"
import tseslint from "typescript-eslint"

/*
 * Rules between the folders of src/, pinned by test/layerRules.test.ts.
 *
 * What each folder may import besides itself and packages: other folders of
 * src/, and "assets". Anything not listed is refused.
 */
const MAY_IMPORT = {
  sim: [],
  net: ["sim", "assets"],
  save: ["sim", "assets"],
  session: ["sim", "net", "save", "assets"],
  render: ["sim", "assets"],
  ui: ["sim", "net", "save", "session", "render", "assets"],
}

/** Packages that only some folders may import. src/sim/ may import none. */
const PACKAGE_USERS = {
  react: ["ui"],
  "react-dom": ["ui"],
  howler: ["ui"],
  i18next: ["ui"],
  three: ["render"],
  peerjs: ["net"],
}

const ROOT = import.meta.dirname

/** The folder of src/ a path is in, "assets", or null for anywhere else. */
const folderOf = (path) => {
  const [top, folder] = relative(ROOT, path).split(sep)
  return top === "src" ? folder : top === "assets" ? top : null
}

const importProblem = (folder, file, source) => {
  if (typeof source !== "string") {
    return "Import a plain string, so the folder rules can check it."
  }
  if (/\/\/|[^/.][^/]*\/\.\.(?:\/|$)/.test(source)) {
    return "Write import paths without `x/../` or `//`."
  }

  const isRelative = /^\.\.?(?:\/|$)/.test(source)
  if (isRelative || /^@?\//.test(source)) {
    const target = folderOf(
      isRelative
        ? resolve(dirname(file), source)
        : join(ROOT, source.replace(/^@/, "")),
    )
    const allowed = [folder, ...MAY_IMPORT[folder]]
    return allowed.includes(target)
      ? null
      : `src/${folder}/ may import only from: ${allowed.join(", ")}.`
  }

  const name = source.split("/")[0]
  return folder === "sim" || PACKAGE_USERS[name]?.includes(folder) === false
    ? `src/${folder}/ must not import ${name}.`
    : null
}

/** Checks imports, re-exports, `import()` and `typeof import()`. */
const folderImports = {
  create(context) {
    const folder = folderOf(context.filename)
    if (!Object.hasOwn(MAY_IMPORT, folder)) return {}

    const check = ({ source }) => {
      if (!source) return
      const message = importProblem(folder, context.filename, source.value)
      if (message) context.report({ node: source, message })
    }
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
      TSImportType: check,
    }
  },
}

const browserGlobals = Object.keys(globals.browser).filter(
  (name) => !(name in globals.builtin),
)

const simPurityRules = {
  files: ["src/sim/**/*.{ts,tsx}"],
  rules: {
    "@typescript-eslint/triple-slash-reference": [
      "error",
      { lib: "never", types: "never", path: "never" },
    ],
    "no-restricted-globals": [
      "error",
      ...[...browserGlobals, "globalThis", "Date"].map((name) => ({
        name,
        message: "src/sim/ is pure: pass data and time in as input.",
      })),
    ],
    "no-restricted-properties": [
      "error",
      {
        object: "Math",
        property: "random",
        message:
          "src/sim/ gives the same result every time: use seeded numbers.",
      },
    ],
  },
}

export default tseslint.config(
  {
    ignores: [
      "dist",
      "node_modules",
      // These two are left as they are.
      "scripts/make-elise-tango.mjs",
      "scripts/make-mountain-king.mjs",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        window: true,
        document: true,
        describe: true,
        it: true,
        expect: true,
      },
    },
  },
  {
    files: ["electron/**/*.js"],
    languageOptions: {
      globals: {
        console: true,
        process: true,
        URL: true,
      },
    },
  },
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { inn: { rules: { "folder-imports": folderImports } } },
    rules: { "inn/folder-imports": "error" },
  },
  simPurityRules,
  {
    files: ["e2e/*.spec.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          name: "@playwright/test",
          importNames: ["test"],
          message: "Use the one of e2e/helpers/, which draws only if asked to.",
        },
      ],
    },
  },
  {
    files: ["src/ui/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended],
  },
)
