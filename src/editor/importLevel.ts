// Admin level import: reads a Geometry Dash .gdlvl / .gmd file (or a bare level string) in the browser, turns every
// object into the GD Place object format and sends them to the server in batches ("importLevel" admin action).
// .gdlvl = gzip + base64url of the .gmd XML, .gmd = plist XML whose k4 holds the level string (usually base64url + gzip).

export type ObjectInfo = { tintable: boolean; solid: boolean }
export type Parsed = { texts: string[]; unknown: number; total: number }

const fromB64url = (s: string) => {
	const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/").replace(/[^A-Za-z0-9+/=]/g, ""))
	const out = new Uint8Array(bin.length)
	for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
	return out
}

const inflate = async (bytes: Uint8Array, format: "gzip" | "deflate") => {
	const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream(format))
	return new Response(stream).text()
}

const inflateAny = async (bytes: Uint8Array) => {
	try {
		return await inflate(bytes, "gzip")
	} catch {
		return inflate(bytes, "deflate") // very old levels are plain zlib
	}
}

// the raw level string ("header;obj;obj;...") from whatever the person picked
export async function levelStringFromFile(text: string): Promise<string> {
	let xml = text.trim()
	if (!xml.startsWith("<")) {
		// .gdlvl (or a bare compressed level string): decode, and see what comes out
		try {
			xml = (await inflateAny(fromB64url(xml))).trim()
		} catch {
			return xml
		}
	}
	if (!xml.startsWith("<")) return xml // it was a bare level string
	const m = xml.match(/<k>k4<\/k>\s*<s>([\s\S]*?)<\/s>/)
	if (!m) throw new Error("No level data (k4) in this file")
	const data = m[1].trim()
	if (data.includes(";")) return data // not compressed
	return (await inflateAny(fromB64url(data))).trim()
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const num = (n: number) => String(Number(n.toFixed(2)))

type Channel = {
	hex: string
	blending: boolean
	opacity: number
	copy?: string // channel this one copies its colour from
	copyOpacity?: boolean
	hsv?: { h: number; s: number; v: number; addS: boolean; addV: boolean }
}

// GD's built-in channels that levels use without defining them (1005 / 1006 = the player colours)
const DEFAULT_CHANNELS: Record<string, string> = { "1005": "7dff00", "1006": "00ffff", "1007": "ffffff", "1004": "ffffff" }

function rgbToHsv(hex: string): [number, number, number] {
	const r = parseInt(hex.slice(0, 2), 16) / 255, g = parseInt(hex.slice(2, 4), 16) / 255, b = parseInt(hex.slice(4, 6), 16) / 255
	const max = Math.max(r, g, b), d = max - Math.min(r, g, b)
	let h = 0
	if (d > 1e-5) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
	return [h * 60, max ? d / max : 0, max]
}
function hsvToHex(h: number, s: number, v: number): string {
	const f = (n: number) => {
		const k = (n + h / 60) % 6
		return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, "0")
	}
	return f(5) + f(3) + f(1)
}

function parseChannels(header: string): Map<string, Channel> {
	const map = new Map<string, Channel>()
	const parts = header.split(",")
	const at = parts.indexOf("kS38")
	if (at < 0 || !parts[at + 1]) return map
	for (const chunk of parts[at + 1].split("|")) {
		const f = chunk.split("_")
		const kv: Record<string, string> = {}
		for (let i = 0; i + 1 < f.length; i += 2) kv[f[i]] = f[i + 1]
		if (kv["6"] === undefined) continue
		const h = (n: string) => clamp(parseInt(kv[n] ?? "255") || 0, 0, 255).toString(16).padStart(2, "0")
		const ch: Channel = {
			hex: h("1") + h("2") + h("3"),
			blending: kv["5"] === "1",
			opacity: kv["7"] === undefined ? 1 : parseFloat(kv["7"]),
		}
		if (kv["9"] && kv["9"] !== "0" && kv["9"] !== "-1") {
			ch.copy = kv["9"]
			ch.copyOpacity = kv["17"] === "1"
			const v = (kv["10"] ?? "").split("a")
			if (v.length >= 5) ch.hsv = { h: parseFloat(v[0]), s: parseFloat(v[1]), v: parseFloat(v[2]), addS: v[3] === "1", addV: v[4] === "1" }
		}
		map.set(kv["6"], ch)
	}
	return map
}

// follows "copy colour" links (with their HSV shift) until a channel that owns its colour
function resolveChannel(channels: Map<string, Channel>, id: string, depth = 0): Channel | undefined {
	const c = channels.get(id)
	if (!c) return DEFAULT_CHANNELS[id] ? { hex: DEFAULT_CHANNELS[id], blending: false, opacity: 1 } : undefined
	if (!c.copy || depth > 10) return c
	const base = resolveChannel(channels, c.copy, depth + 1)
	if (!base) return c
	let hex = base.hex
	if (c.hsv) {
		const [h, s, v] = rgbToHsv(base.hex)
		hex = hsvToHex(
			(((h + c.hsv.h) % 360) + 360) % 360,
			clamp(c.hsv.addS ? s + c.hsv.s : s * c.hsv.s, 0, 1),
			clamp(c.hsv.addV ? v + c.hsv.v : v * c.hsv.v, 0, 1)
		)
	}
	return { hex, blending: c.blending, opacity: c.copyOpacity ? base.opacity : c.opacity }
}

export function parseLevelString(level: string, info: Map<number, ObjectInfo>): Parsed {
	const segments = level.split(";")
	const channels = parseChannels(segments[0] ?? "")
	const texts: string[] = []
	let unknown = 0
	let total = 0
	for (let s = 1; s < segments.length; s++) {
		const seg = segments[s]
		if (!seg) continue
		total++
		const f = seg.split(",")
		const p: Record<string, string> = {}
		for (let i = 0; i + 1 < f.length; i += 2) p[f[i]] = f[i + 1]
		const id = parseInt(p["1"])
		const meta = info.get(id)
		const x = parseFloat(p["2"])
		const y = parseFloat(p["3"])
		if (!meta || !Number.isFinite(x) || !Number.isFinite(y)) {
			unknown++
			continue
		}
		let rot = Math.round(parseFloat(p["6"] ?? "0") || 0)
		let flip = p["4"] === "1" ? 1 : 0
		if (p["5"] === "1") {
			flip ^= 1 // GD Place has one flip: flipY = flipX + 180 degrees
			rot += 180
		}
		rot = ((rot % 360) + 360) % 360
		if (meta.solid) rot = (Math.round(rot / 90) * 90) % 360
		const scale = clamp(parseFloat(p["32"] ?? "1") || 1, 0.5, 2)
		const z = clamp(parseInt(p["25"] ?? "0") || 0, -1, 121)
		const gl = parseInt(p["24"] ?? "0") || 0 // GD 2.2 z layer: 1 = B4 .. 4 = B1, 5 = T1 .. 7 = T3
		const layer = gl >= 1 && gl <= 7 ? gl - 4 : 0
		const color = (key: string): [string, number, number] => {
			if (!meta.tintable) return ["ffffff", 0, 1]
			const c = resolveChannel(channels, p[key] ?? "")
			if (!c) return ["ffffff", 0, 1]
			const opacity = clamp(Number.isFinite(c.opacity) ? c.opacity : 1, 0.2, 1)
			// additive blending with black adds nothing, so it is invisible in Geometry Dash. The server refuses blending + pure black,
			// so keep the blending and use the closest allowed colour (it must NOT become a normal black object)
			const hex = c.blending && c.hex === "000000" ? "010101" : c.hex
			return [hex, c.blending ? 1 : 0, opacity]
		}
		const main = color("21")
		const detail = p["22"] !== undefined ? color("22") : main
		texts.push(
			[id, num(x), num(y), rot, flip, num(scale), z, main[0], main[1], num(main[2]), detail[0], detail[1], num(detail[2])].concat(layer ? [layer] : []).join(";")
		)
	}
	return { texts, unknown, total }
}
