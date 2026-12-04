// Playtest: turns the part of the shared level from a given x onwards into a Geometry Dash level string, so the
// Web Dashers game engine (public/playtest, see scripts/build-playtest.mjs) can run it.
import { get } from "svelte/store"
import { api } from "../backend/init"
import { levelSize } from "../backend/state"
import { b64url, buildHeader, gzip, rgb } from "./exportGmd"
import { GDObject, type GdColor } from "./object"

const CHUNK = 20 * 30 // one chunk = 20 x 20 cells of 30 units
const RUNWAY = 300 // empty space (units) before the first object, so the cube does not spawn inside a block
const MAX_LENGTH = 30 * 400 // play at most 400 cells (about 38 s) from the start point

export async function buildPlaytestLevel(startX: number): Promise<{ level: string; count: number }> {
	const size = get(levelSize)
	const cols = Math.ceil(((size?.width ?? 2600) * 30) / CHUNK)
	const rows = Math.max(1, Math.ceil(((size?.height ?? 80) * 30) / CHUNK))
	const first = Math.max(0, Math.floor(startX / CHUNK))
	const last = Math.min(cols - 1, Math.floor((startX + MAX_LENGTH) / CHUNK))

	const names: string[] = []
	for (let x = first; x <= last; x++) for (let y = 0; y < rows; y++) names.push(`${x},${y}`)

	const objects: GDObject[] = []
	for (let i = 0; i < names.length; i += 8) {
		const batch = await Promise.all(
			names.slice(i, i + 8).map((c) => api<{ objects: Record<string, string> }>(`chunk?c=${c}`))
		)
		for (const res of batch) {
			for (const text of Object.values(res.objects ?? {})) {
				try {
					const o = GDObject.fromDatabaseString(text)
					if (Number.isFinite(o.x) && Number.isFinite(o.y) && o.x >= startX && o.x <= startX + MAX_LENGTH) objects.push(o)
				} catch {}
			}
		}
	}
	if (!objects.length) return { level: "", count: 0 }
	objects.sort((a, b) => a.x - b.x)

	const channels = new Map<string, number>()
	const channelStrings: string[] = []
	const channelOf = (c: GdColor) => {
		const key = `${c.hex}|${c.blending ? 1 : 0}|${c.opacity}`
		let id = channels.get(key)
		if (id === undefined) {
			id = Math.min(channels.size + 1, 999)
			channels.set(key, id)
			const [r, g, b] = rgb(c.hex)
			channelStrings.push(
				`1_${r}_2_${g}_3_${b}_11_255_12_255_13_255_4_-1` +
					`${c.blending ? "_5_1" : ""}_6_${id}_7_${Number.isFinite(c.opacity) ? c.opacity : 1}_15_1_18_0_8_1`
			)
		}
		return id
	}

	const parts: string[] = []
	for (const o of objects) {
		let p = `1,${o.id},2,${o.x - startX + RUNWAY},3,${o.y}`
		if (o.flip) p += ",4,1"
		if (o.rotation) p += `,6,${o.rotation}`
		if (o.scale && o.scale !== 1) p += `,32,${o.scale}`
		if (o.zOrder) p += `,25,${o.zOrder}`
		p += `,21,${channelOf(o.mainColor)},22,${channelOf(o.detailColor)}`
		parts.push(p)
	}
	const data = buildHeader(channelStrings) + parts.join(";") + ";"
	return { level: b64url(await gzip(data)), count: parts.length }
}
