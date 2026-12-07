// Shared state fetched from /api/state (replaces Firebase's onValue listeners)
import { writable } from "svelte/store"
import { api, logOnce, syncClock } from "./init"
import { applyMe, authEpoch } from "./auth"
import defaultColors from "../defaultColors.json"
import { toast } from "../ui/notify"

export type EditorState = {
    placeTimer: number
    deleteTimer: number
    canEdit: boolean
}

export const editorState = writable<EditorState | null>(null)
export const placeTimerMaxCommon = writable<number>(0)
export const deleteTimerMaxCommon = writable<number>(0)
export type GlobalMessage = { id: string; text: string }
export const globalMessage = writable<GlobalMessage | null>(null)
export const adminSettings = writable<{ chunkObjectLimit: number | null } | null>(null)
// build area size in grid cells (set by admins)
export const levelSize = writable<{ width: number; height: number } | null>(null)
// level settings shared by everybody (admins change them in the Level settings popup)
export const levelSettings = writable<{ startMode: number; startSpeed: number; name: string }>({ startMode: 0, startSpeed: 0, name: "gdplace" })
export const streamLink = writable<string | null>(null)
export const userCount = writable<number | null>(null)
export const totals = writable({ placed: 0, deleted: 0 })
export const colorChanges = writable<{ BG_CHANGES: any[]; GROUND_CHANGES: any[] }>({
    BG_CHANGES: defaultColors.BG_CHANGES,
    GROUND_CHANGES: defaultColors.GROUND_CHANGES,
})

// Global message from an admin: shown as a normal notification (same popup as "Message sent"),
// once per message id on this browser.
const SEEN_KEY = "gdplace_seen_message"
function announce(m: GlobalMessage | null) {
    if (!m) return
    let seen = ""
    try {
        seen = localStorage.getItem(SEEN_KEY) || ""
    } catch {}
    if (m.id === seen) return
    try {
        localStorage.setItem(SEEN_KEY, m.id)
    } catch {}
    toast.push(m.text, { kind: "info" })
}

// "Reload everyone's page" (Admin). The editor registers a hook that saves the user's
// progress before the page reloads.
export const reloadHook: { fn: (() => void) | null } = { fn: null }
const RELOAD_SEEN_KEY = "gdplace_seen_reload"
let firstState = true
function checkReload(id: string | null | undefined) {
    const cur = id ? String(id) : "0"
    let seen: string | null = null
    try {
        seen = localStorage.getItem(RELOAD_SEEN_KEY)
    } catch {}
    try {
        localStorage.setItem(RELOAD_SEEN_KEY, cur)
    } catch {}
    // first visit on this browser, or the page has just loaded (it already runs the newest code): only remember the id
    const fresh = firstState
    firstState = false
    if (fresh || seen === null || seen === cur) return
    if (reloadHook.fn) reloadHook.fn()
    else window.location.reload()
}

export let serverSeq = 0
let resolveReady: () => void
export const ready = new Promise<void>((r) => (resolveReady = r))

export async function refreshState() {
    const epoch = authEpoch
    try {
        const s = await api("state")
        syncClock(s.serverTime)
        if (!serverSeq) serverSeq = s.seq
        editorState.set(s.editorState)
        placeTimerMaxCommon.set(s.editorState.placeTimer)
        deleteTimerMaxCommon.set(s.editorState.deleteTimer)
        const rawStreamLink = String(s.streamLink || "").trim()
        let safeStreamLink: string | null = null
        if (rawStreamLink && rawStreamLink.length <= 300) {
            try {
                const parsed = new URL(rawStreamLink)
                if (
                    (parsed.protocol === "https:" || parsed.protocol === "http:") &&
                    parsed.hostname &&
                    !parsed.username &&
                    !parsed.password
                ) safeStreamLink = parsed.toString()
            } catch {}
        }
        streamLink.set(safeStreamLink)
        globalMessage.set(s.message ?? null)
        announce(s.message ?? null)
        checkReload(s.reloadId)
        adminSettings.set(s.adminSettings ?? null)
        if (s.level) {
            levelSize.set({ width: +s.level.width, height: +s.level.height })
            levelSettings.set({ startMode: +s.level.startMode || 0, startSpeed: +s.level.startSpeed || 0, name: String(s.level.name || "gdplace") })
        }
        userCount.set(s.userCount)
        totals.set({ placed: s.totalPlaced, deleted: s.totalDeleted })
        colorChanges.set(s.colors)
        if (epoch === authEpoch) applyMe(s.me) // not if a login / logout happened while this request was in flight
        stateFailures = 0
    } catch (e) {
        stateFailures++
        logOnce("state", "state refresh failed", e)
    } finally {
        resolveReady()
    }
}

let stateFailures = 0
let stateSkip = 0
refreshState()
setInterval(() => {
    if (document.hidden) return
    // while the server keeps failing, back off (15 s, 30 s, 60 s ... up to 2 min) instead of hammering it
    if (stateFailures > 0 && stateSkip++ < Math.min(2 ** (stateFailures - 1) - 1, 7)) return
    stateSkip = 0
    refreshState()
}, 15000)
