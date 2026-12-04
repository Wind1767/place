// Update log shown by the scroll button (top-left, under the music button).
// Add a new entry at the TOP of the list for every update: the newest entry is the one that makes the
// little red "!" appear on the button for players who have not read it yet.
export type UpdateEntry = {
    version: string
    date: string
    title: string
    changes: string[]
}

export const UPDATE_LOG: UpdateEntry[] = [
    {
        version: "1.2.0",
        date: "Dec 4, 2026",
        title: "Playtest, Web Dashers objects & level import",
        changes: [
            "New Playtest button: play the level from the left edge of your screen as a platformer. Move with A / D, the arrows or the on-screen buttons, jump with Space, and turn the level music on or off.",
            "1497 more objects (blocks, hazards and decoration) from the Web Dashers editor, in the block, spike and new 'wd_deco' tabs.",
            "New Copy tool (key C) and an HSV + hex colour picker.",
            "New setting: Show hitboxes.",
            "Admins can import a level from .gdlvl or .gmd, and export to .gdlvl or .gmd.",
        ],
    },
    {
        version: "1.1.0",
        date: "Oct 26, 2026",
        title: "Floating notices & gradient names",
        changes: [
            "Placing and deleting now shows 'Placed by' / 'Deleted by' as a text that floats up from the objects.",
            "Admins can give names advanced gradients: rotation, spin, radial / conic, repeat and up to 8 colours.",
            "The stream link now shows at the top of the editor.",
            "The login window no longer slides to the side when it is closed.",
            "Settings are grouped, and there is a new option to hide the floating 'Placed by' texts.",
            "The Admin panel is split into tabs, with hints under the timers.",
            "Press Esc to close the login window.",
            "Removed unused code, assets and libraries, so the game loads faster.",
            "Security: stricter object checks, cooldown fix for very short timers, request size limit, login rate limit fallback and a cap of 10 sessions per account.",
        ],
    },
    {
        version: "1.0.3",
        date: "Oct 25, 2026",
        title: "UI Tweaks",
        changes: [
            "Center align bullet.",
            "Change 'New' text in update log to 'Lastest'.",
            "Add a button to cancel place blocks.",
            "Move object cagetory icon to down a bit.",
        ],
    },
    {
        version: "1.0.2",
        date: "Oct 25, 2026",
        title: "Litte bugsfix",
        changes: [
            "Fixed 'Database Error' message when place high object as one.",
            "Fixed Update Log button Z-index.",
        ],
    },
    {
        version: "1.0.1",
        date: "Oct 25, 2026",
        title: "Interface rework",
        changes: [
            "Added Update Log.",
            "Music, Update Log, Settings and profile buttons now share one size and one grid, so they line up on every screen.",
            "The object list bar is exactly centred and its size follows the screen width. Category tabs are centred too and scroll sideways when they do not fit.",
            "The bottom row keeps the mode button and Place at a fixed, finger-friendly height."
        ],
    },
    {
        version: "1.0.0",
        date: "Oct 18, 2026",
        title: "Inital release.",
        changes: [
            "Initial release.",
        ],
    },
]
