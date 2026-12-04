// Builds src/hitboxes.json (hitbox of every GD Place object that has one) from the Web Dashers object table.
// Usage: node scripts/gen-hitboxes.mjs /path/to/web-dashers.github.io
import { readFileSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
const wd = process.argv[2]
if (!wd) throw new Error("usage: gen-hitboxes.mjs <web-dashers checkout>")
globalThis.window = {}
createRequire(import.meta.url)(`${wd}/assets/scripts/game/allObjects.js`)
const all = window.allobjects()
const mine = JSON.parse(readFileSync(new URL("../src/objects.json", import.meta.url), "utf8"))
const r = (n) => Math.round(n * 100) / 100
const out = {}
for (const m of mine) {
	const o = all[m.id]
	if (!o) continue
	let box = null
	if (o.type === "hazard" && o.hitbox_radius) box = { k: "hazard", r: r(o.hitbox_radius) }
	else if (o.type === "hazard" && o.spriteW && o.hitboxScaleX) box = { k: "hazard", w: r(o.spriteW * o.hitboxScaleX), h: r(o.spriteH * o.hitboxScaleY) }
	else if (o.type === "hazard" && o.gridW) box = { k: "hazard", w: r(o.gridW * 30), h: r(o.gridH * 30) }
	else if (["solid", "pad", "ring"].includes(o.type) && o.gridW) box = { k: o.type === "solid" ? "solid" : "special", w: r(o.gridW * 30), h: r(o.gridH * 30) }
	if (box) out[m.id] = box
}
writeFileSync(new URL("../src/hitboxes.json", import.meta.url), JSON.stringify(out) + "\n")
console.log(Object.keys(out).length, "hitboxes")
