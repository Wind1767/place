import { pixiApp } from "../editor/app"
import { writable } from "svelte/store"

// `group` decides under which heading the setting is listed in the Settings window.
export const SETTING_GROUPS = ["Information", "Game view", "Playtest", "Interface"]

const DEFAULT_SETTINGS = {
    showDeletion: {
        group: "Information",
        enabled: true,
        label: "Show who deleted an object",
    },
    showFloaters: {
        group: "Information",
        enabled: true,
        label: "Show 'Placed by' / 'Deleted by' texts",
    },
    showTooltips: {
        group: "Information",
        enabled: true,
        label: "Show who placed an object",
    },
    disableBG: {
        group: "Game view",
        enabled: false,
        label: "Disable background colors",
    },
    showGrid: {
        group: "Game view",
        enabled: true,
        label: "Show grid lines",
        cb: () => {
            pixiApp?.editorNode?.toggleGrid()
        },
    },
    hideGround: {
        group: "Game view",
        enabled: false,
        label: "Hide ground",
        cb: () => {
            pixiApp?.editorNode?.toggleGround()
        },
    },
    showObjInfo: {
        group: "Information",
        enabled: false,
        label: "Show object info on select",
    },
    showObjectOutline: {
        group: "Game view",
        enabled: false,
        label: "Show outline around objects",
    },
    hideDecoObjects: {
        group: "Game view",
        enabled: false,
        label: "Hide decoration objects",
        cb: () => {
            pixiApp?.editorNode?.toggleDecoObjects()
        },
    },
    showDanger: {
        group: "Game view",
        enabled: false,
        label: "Reveal dangerous objects",
        cb: () => {
            pixiApp?.editorNode?.toggleDangerObjects()
        },
    },
    showHitboxes: {
        group: "Game view",
        enabled: false,
        label: "Show hitboxes",
        cb: () => {
            pixiApp?.editorNode?.toggleHitboxes()
        },
    },
    noclip: {
        group: "Playtest",
        enabled: false,
        label: "Noclip (hazards do not kill)",
        cb: () => {},
    },
    hideMenu: {
        group: "Interface",
        enabled: false,
        label: "Hide menu",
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

// back to the factory values (the music volume is not touched)
export function resetSettings() {
    for (const k of Object.keys(FACTORY)) {
        settings[k].enabled = FACTORY[k]
        settings[k].cb && settings[k].cb()
    }
    settings_writable.update((s: any) => s)
    saveSettings()
}
