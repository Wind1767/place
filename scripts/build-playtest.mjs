// Builds public/playtest/ (the Playtest game engine) from Web Dashers: https://github.com/web-dashers/web-dashers.github.io
// It runs automatically before `npm run build` (see "prebuild" in package.json), so the Web Dashers files never have to
// be committed here (the project has no license file). It clones Web Dashers (shallow) and copies only the files that the
// playtest loads (scripts/playtest/files.txt). If public/playtest already exists it does nothing.
// Usage: node scripts/build-playtest.mjs [path to a Web Dashers checkout]  (without a path it clones from GitHub)
import { execFileSync } from "node:child_process"
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { tmpdir } from "node:os"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const out = resolve(here, "../public/playtest")
if (existsSync(join(out, "playtest.html")) && !process.argv[2]) {
	console.log("playtest: public/playtest already exists, skipping")
	process.exit(0)
}

let src = process.argv[2] && resolve(process.argv[2])
let tmp = null
try {
	if (!src) {
		tmp = mkdtempSync(join(tmpdir(), "web-dashers-"))
		console.log("playtest: cloning Web Dashers ...")
		execFileSync("git", ["clone", "--depth", "1", "https://github.com/web-dashers/web-dashers.github.io", tmp], { stdio: "inherit" })
		src = tmp
	}
	rmSync(out, { recursive: true, force: true })
	mkdirSync(out, { recursive: true })
	const files = readFileSync(join(here, "playtest/files.txt"), "utf8").split("\n").map((l) => l.trim()).filter(Boolean)
	for (const f of files) {
		mkdirSync(dirname(join(out, f)), { recursive: true })
		copyFileSync(join(src, f), join(out, f))
	}
	for (const f of ["playtest.html", "playtest.js"]) copyFileSync(join(here, "playtest", f), join(out, f))
	console.log(`playtest: built ${files.length + 2} files in public/playtest`)
} catch (e) {
	// never fail the whole build for this: the Playtest button then tells the player that it is not installed
	rmSync(out, { recursive: true, force: true })
	console.warn("playtest: could not build public/playtest, the Playtest button will be unavailable:", e.message)
} finally {
	if (tmp) rmSync(tmp, { recursive: true, force: true })
}
