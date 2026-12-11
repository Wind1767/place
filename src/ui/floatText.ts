import { get, writable } from "svelte/store"
import { currentUserData } from "../backend/auth"
import { getUsernameBadge } from "../backend/database"
import { nameCss, parseNameStyle } from "../utils/nameStyle"

// "Placed by <name>" / "Deleted by <name>": a short text that floats up from the spot where the
// objects were placed / deleted and fades out. Replaces the old popup notification for these actions.
// The position is kept in WORLD coordinates, FloatingText.svelte turns it into screen pixels every
// frame, so the text stays on its spot while the camera moves.
export type Floater = {
    id: number
    wx: number
    wy: number
    verb: string
    count: number
    name: string
    badge: number // moderator / elder mod / ... badge shown before the name (0 = none)
    css: string // inline style of the name (solid colour or gradient)
    dy: number // extra offset in px, so two texts on the same spot do not overlap
}

export const FLOAT_MS = 2200

export const floaters = writable<Floater[]>([])
let nextId = 1

export async function floatAction(
    verb: "Placed" | "Deleted" | "Recolored",
    points: { x: number; y: number }[],
    dy = 0
) {
    if (!points.length) return
    let sx = 0
    let sy = 0
    for (const p of points) {
        sx += p.x
        sy += p.y
    }
    const me = get(currentUserData)?.data
    const badge = me?.username ? await getUsernameBadge(me.username).catch(() => 0) : 0
    const id = nextId++
    const f: Floater = {
        id,
        wx: sx / points.length,
        wy: sy / points.length,
        verb,
        count: points.length,
        name: me?.username ?? "you",
        badge,
        css: nameCss(parseNameStyle(me?.displayColor)),
        dy,
    }
    floaters.update((l) => [...l, f])
    setTimeout(() => floaters.update((l) => l.filter((x) => x.id !== id)), FLOAT_MS + 100)
}
