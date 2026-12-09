// Export the whole level as a Geometry Dash .gdlvl file (level name "gdplace",
// description = the website's address).
// .gdlvl = the .gmd plist XML, gzip-compressed and base64url-encoded.
import { GDObject, GdColor } from "./object"
import { api } from "../backend/init"
import { levelSettings } from "../backend/state"
import { get } from "svelte/store"

export const b64url = (bytes: Uint8Array) => {
    let bin = ""
    const step = 0x8000
    for (let i = 0; i < bytes.length; i += step)
        bin += String.fromCharCode(...bytes.subarray(i, i + step))
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_")
}

export const gzip = async (text: string) => {
    const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))
    return new Uint8Array(await new Response(stream).arrayBuffer())
}

export const rgb = (hex: string) => {
    const n = parseInt(hex, 16) || 0
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

// level header: BG + ground colours, then one custom colour channel per distinct colour used
export function buildHeader(channelStrings: string[]) {
    const base = [
        "1_40_2_125_3_255_11_255_12_255_13_255_4_-1_6_1000_7_1_15_1_18_0_8_1",
        "1_0_2_102_3_255_11_255_12_255_13_255_4_-1_6_1001_7_1_15_1_18_0_8_1",
        "1_0_2_102_3_255_11_255_12_255_13_255_4_-1_6_1009_7_1_15_1_18_0_8_1",
        "1_255_2_255_3_255_11_255_12_255_13_255_4_-1_6_1002_5_1_7_1_15_1_18_0_8_1",
    ]
    const all = [...base, ...channelStrings].join("|") + "|"
    return (
        `kS38,${all},kA13,0,kA15,0,kA16,0,kA14,,kA6,0,kA7,0,kA25,0,kA17,0,kA18,0,kS39,0,` +
        `kA2,0,kA3,0,kA8,0,kA4,0,kA9,0,kA10,0,kA22,0,kA23,0,kA24,0,kA27,1,kA28,0,kA29,0,` +
        `kA31,1,kA32,1,kA36,0,kA43,0,kA44,0,kA45,1,kA46,0,kA33,1,kA34,1,kA35,0,kA37,1,` +
        `kA38,1,kA39,1,kA40,1,kA41,1,kA42,1,kA48,1,kA11,0;`
    )
}


// ---- trigger parameters -> real Geometry Dash object keys ----
// GDPlace packs a trigger's settings into startMode / startSpeed (the same tables as playtestRun.ts and
// triggerInfo.ts). The game does not know those fields, so every trigger is written with its real keys.
const PULSE_HEX = [0xffffff, 0xff0000, 0xff8000, 0xffff00, 0x00ff00, 0x00ffff, 0x0066ff, 0x8000ff, 0xff00ff, 0x000000]
const PULSE_TIMES = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8]
const SPAWN_DELAYS = [0, 0.25, 0.5, 1, 2, 3, 4, 6, 8, 10]
const COLOUR_FADES = [0, 0.5, 1, 2, 3, 5, 8, 10, 15, 20]
const MOVE_DISTANCES = [30, 60, 150, 300, 600]
const MOVE_TIMES = [0.25, 0.5, 1, 2, 4]
const ALPHA_FADES = [0, 0.5, 1, 2, 4]
const GD_GAMEMODE = [0, 1, 2, 3, 5, 6] // cube, ship, ball, ufo, robot, spider (GD's wave is 4)

function triggerKeys(o: GDObject, spawnTargets: Set<number>): string {
    const mode = o.startMode || 0
    const sp = o.startSpeed || 0
    let k = ""
    switch (o.id) {
        case 31: // Start Pos: game mode and speed
            return `,kA2,${GD_GAMEMODE[mode] ?? 0},kA4,${sp}`
        case 899: {
            const [r, g, b] = rgb(o.mainColor.hex)
            // colour channel 1000 = background, 1001 = ground
            k = `,7,${r},8,${g},9,${b},10,${COLOUR_FADES[sp] ?? 0},23,${mode ? 1001 : 1000},35,1`
            break
        }
        case 901: {
            const d = MOVE_DISTANCES[Math.floor(sp / 4) % 5]
            const dir = sp % 4 // up, down, left, right (y-up like the game)
            const dx = dir === 2 ? -d : dir === 3 ? d : 0
            const dy = dir === 0 ? d : dir === 1 ? -d : 0
            k = `,28,${dx},29,${dy},10,${MOVE_TIMES[Math.floor(sp / 20) % 5]},51,${mode}`
            break
        }
        case 1049:
            k = `,51,${mode},56,${sp ? 1 : 0}`
            break
        case 1007:
            k = `,35,${((sp % 11) / 10).toFixed(1)},10,${ALPHA_FADES[Math.floor(sp / 11) % 5]},51,${mode}`
            break
        case 1006: {
            const c = PULSE_HEX[sp % 10]
            k = `,7,${(c >> 16) & 255},8,${(c >> 8) & 255},9,${c & 255},45,0,46,0,47,${PULSE_TIMES[Math.floor(sp / 10) % 10]},52,1,51,${mode}`
            break
        }
        case 1268:
            k = `,51,${mode},63,${SPAWN_DELAYS[sp % 10]}`
            break
        default:
            return ""
    }
    // a trigger whose own group is spawned by a Spawn trigger only runs when spawned (GD: "spawn triggered")
    if (o.group && spawnTargets.has(o.group)) k += ",62,1,87,1"
    return k
}

export async function exportLevel(format: "gdlvl" | "gmd") {
    const levelName = get(levelSettings).name
    // admin-only: the server checks the admin session
    const { objects } = (await api("admin", { action: "exportLevel" })) as { objects: string[] }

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

    const parsed: GDObject[] = []
    for (const s of objects) {
        try {
            parsed.push(GDObject.fromDatabaseString(s))
        } catch {
            continue
        }
    }
    const spawnTargets = new Set<number>(parsed.filter((o) => o.id === 1268 && o.startMode).map((o) => o.startMode))

    const parts: string[] = []
    for (const o of parsed) {
        if (!Number.isFinite(o.id) || !Number.isFinite(o.x) || !Number.isFinite(o.y)) continue
        let p = `1,${o.id},2,${o.x},3,${o.y}`
        if (o.flip) p += ",4,1"
        if (o.rotation) p += `,6,${o.rotation}`
        if (o.scale && o.scale !== 1) p += `,32,${o.scale}`
        if (o.zLayer) p += `,24,${o.zLayer + 4}`
        if (o.zOrder) p += `,25,${o.zOrder}`
        if (o.group) p += `,57,${o.group}`
        if (o.editorLayer) p += `,20,${o.editorLayer}`
        if (o.text) p += `,31,${b64url(new TextEncoder().encode(o.text))}`
        p += triggerKeys(o, spawnTargets)
        p += `,21,${channelOf(o.mainColor)},22,${channelOf(o.detailColor)}`
        parts.push(p)
    }

    const levelData = buildHeader(channelStrings) + parts.join(";") + (parts.length ? ";" : "")
    const levelString = b64url(await gzip(levelData))
    const desc = b64url(new TextEncoder().encode(window.location.host))

    const gmd =
        `<?xml version="1.0"?><plist version="1.0" gjver="2.0"><dict>` +
        `<k>kCEK</k><i>4</i><k>k2</k><s>${levelName}</s><k>k3</k><s>${desc}</s>` +
        `<k>k4</k><s>${levelString}</s><k>k5</k><s>gdplace</s><k>k13</k><t /><k>k21</k><i>2</i>` +
        `<k>k16</k><i>1</i><k>k80</k><i>0</i><k>k50</k><i>45</i></dict></plist>`

    // .gdlvl: gzip + base64url of the whole .gmd XML; .gmd: the plain plist XML
    const file = format === "gmd" ? gmd : b64url(await gzip(gmd))

    const url = URL.createObjectURL(new Blob([file], { type: format === "gmd" ? "application/xml" : "application/octet-stream" }))
    const a = document.createElement("a")
    a.href = url
    a.download = `${levelName}.${format}`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
    return parts.length
}

export const exportGdlvl = () => exportLevel("gdlvl")
export const exportGmd = () => exportLevel("gmd")
