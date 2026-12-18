import { readFileSync } from "node:fs"

const [version, digest] = process.argv.slice(2)
if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version ?? "")) {
  console.error("Usage: node scripts/release-notes.mjs X.Y.Z [sha256:digest]")
  process.exit(1)
}

const changelog = readFileSync("CHANGELOG.md", "utf8")
const heading = new RegExp(
  `^## ${version.replaceAll(".", "\\.")}(?: |$).*$`,
  "m"
)
const start = changelog.search(heading)
if (start === -1) {
  console.error(`CHANGELOG.md has no section for ${version}.`)
  process.exit(1)
}
const body = changelog.slice(start).split("\n").slice(1)
const end = body.findIndex((line) => line.startsWith("## "))
const changes = (end === -1 ? body : body.slice(0, end)).join("\n").trim()

const lock = JSON.parse(
  readFileSync("contracts/crucible-api.lock.json", "utf8")
)
const image = "ghcr.io/molecularfoundrycrucible/crucible-hub"
const minor = version.includes("-") ? undefined : version.replace(/\.\d+$/, "")

console.log(
  [
    changes,
    "",
    "## Container image",
    "",
    `- \`${image}:${version}\`${minor ? ` (also \`${image}:${minor}\`)` : ""}`,
    ...(digest ? [`- Digest: \`${digest}\``] : []),
    ...(lock.minimumRelease
      ? [`- Requires Crucible API ${lock.minimumRelease} or later`]
      : []),
  ].join("\n")
)
