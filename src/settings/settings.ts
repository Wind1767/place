import { pixiApp } from "../editor/app"
import { writable } from "svelte/store"

// `group` decides under which heading the setting is listed in the Settings window.
export const SETTING_GROUPS = ["Gameplay", "Visual", "Editor", "Other"]

const DEFAULT_SETTINGS = {
    showDeletion: {
        group: "Other",
        enabled: true,
        label: "Show who deleted an object",
        info: "Shows the name of the player who deleted an object when you hover it.",
    },
    showFloaters: {
        group: "Other",
        enabled: true,
        label: "Show 'Placed by' / 'Deleted by' texts",
        info: "Shows small floating 'Placed by' and 'Deleted by' texts when someone builds near you.",
    },
    showTooltips: {
        group: "Other",
        enabled: true,
        label: "Show who placed an object",
        info: "Shows who placed an object when you hover or tap it.",
    },
    disableBG: {
        group: "Visual",
        enabled: false,
        label: "Disable background colors",
        info: "Turns off the colour changes of the background.",
    },
    showGrid: {
        group: "Visual",
        enabled: true,
        label: "Show grid lines",
        info: "Draws the grid lines over the build area.",
        cb: () => {
            pixiApp?.editorNode?.toggleGrid()
        },
    },
    hideGround: {
        group: "Visual",
        enabled: false,
        label: "Hide ground",
        info: "Hides the ground so you can see the bottom of the level.",
        cb: () => {
            pixiApp?.editorNode?.toggleGround()
        },
    },
    showObjInfo: {
        group: "Editor",
        enabled: false,
        label: "Show object info on select",
        info: "Shows the id, position, rotation and colours of the selected object.",
    },
    showObjectOutline: {
        group: "Visual",
        enabled: false,
        label: "Show outline around objects",
        info: "Draws an outline around every object.",
    },
    hideDecoObjects: {
        group: "Visual",
        enabled: false,
        label: "Hide decoration objects",
        info: "Hides decoration objects, only blocks and hazards stay.",
        cb: () => {
            pixiApp?.editorNode?.toggleDecoObjects()
        },
    },
    showDanger: {
        group: "Visual",
        enabled: false,
        label: "Reveal dangerous objects",
        info: "Highlights the objects that can kill the player.",
        cb: () => {
            pixiApp?.editorNode?.toggleDangerObjects()
        },
    },
    showHitboxes: {
        group: "Visual",
        enabled: false,
        label: "Show hitboxes",
        info: "Shows hitboxes: red = hazard, blue = solid, green = pad, ring or portal.",
        cb: () => {
            pixiApp?.editorNode?.toggleHitboxes()
        },
    },
    noclip: {
        group: "Gameplay",
        enabled: false,
        label: "Noclip (hazards do not kill)",
        info: "The player does not die from hazards in the playtest. Solid blocks still stop you.",
        cb: () => {},
    },
    startAtStartPos: {
        group: "Gameplay",
        enabled: true,
        label: "Start at Start Pos",
        info: "The playtest begins at the nearest Start Pos object. Turn it off to start from the left edge of your screen instead.",
        cb: () => {},
    },
    freeMode: {
        group: "Gameplay",
        enabled: false,
        label: "Free Mode",
        info: "In the playtest every gamemode can be steered freely left and right with A / D. When off, only the cube walks freely and the other gamemodes run forward by themselves like in Geometry Dash.",
        cb: () => {},
    },
    hideUi: {
        group: "Editor",
        enabled: false,
        label: "Hide editor buttons",
        info: "Hides the editor buttons (menu, zoom, copy, layers) to see the whole map. Turn it off here to get them back.",
    },
    hideMenu: {
        group: "Editor",
        enabled: false,
        label: "Hide menu",
        info: "Hides the build menu. Use the View button to get it back.",
    },
}

// the factory values, taken before the saved settings are applied (used by "Reset")
const FACTORY: Record<string, boolean> = Object.fromEntries(
    Object.entries(DEFAULT_SETTINGS).map(([k, v]: any) => [k, !!v.enabled])
)

export let settings_writable: any = writable(DEFAULT_SETTINGS)
export let settings: any = DEFAULT_SETTINGS

try {
    let savedSettings: any = localStorage.getItem("editorSettings")

    if (savedSettings) {
        savedSettings = JSON.parse(savedSettings)
        let new_settings = DEFAULT_SETTINGS
        Object.keys(savedSettings).forEach((k) => {
            if (!new_settings[k]) return // setting that no longer exists (e.g. the old "Hide selection outline")
            new_settings[k].enabled = !!savedSettings[k]
        })
        settings_writable.set(new_settings)
    }
} catch (e) {
    console.error(e)
    localStorage.removeItem("editorSettings")
}

export const saveSettings = () => {
    let s = {}
    Object.keys(settings).forEach((k) => {
        s[k] = settings[k]?.enabled || false
    })

    localStorage.setItem("editorSettings", JSON.stringify(s))
}

// ---- music volume ----
// music volume 0..1 (applied on top of the global volume set in utils/audio.ts)
const loadVolume = () => {
    try {
        const v = parseFloat(localStorage.getItem("editorMusicVolume") ?? "")
        if (Number.isFinite(v)) return Math.min(1, Math.max(0, v))
    } catch {}
    return 1
}
export const musicVolume = writable<number>(loadVolume())
let _musicVolume = loadVolume()
musicVolume.subscribe((v) => {
    _musicVolume = v
    try {
        localStorage.setItem("editorMusicVolume", String(v))
    } catch {}
    try {
        pixiApp?.music?.volume(v)
    } catch {}
})
export const getMusicVolume = () => _musicVolume

export const GUI_SCALE_MIN = 0.5
const loadGuiScale = () => {
	try {
		const v = parseFloat(localStorage.getItem("editorGuiScale") ?? "")
		if (Number.isFinite(v)) return Math.min(1, Math.max(GUI_SCALE_MIN, v))
	} catch {}
	return 1
}
export const guiScale = writable<number>(loadGuiScale())
guiScale.subscribe((v) => {
	try {
		localStorage.setItem("editorGuiScale", String(v))
	} catch {}
	if (typeof document !== "undefined") document.documentElement.style.setProperty("--gui-scale", String(v))
})

// back to the factory values (the music volume is not touched)
export function resetSettings() {
    for (const k of Object.keys(FACTORY)) {
        settings[k].enabled = FACTORY[k]
        settings[k].cb && settings[k].cb()
    }
    settings_writable.update((s: any) => s)
    saveSettings()
}
