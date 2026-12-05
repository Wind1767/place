<script lang="ts">
    // Settings window in the style of the Geometry Dash options screen: categories on the left (the active one is
    // green), the options of the chosen category on the right, Reset / Close at the bottom.
    import {
        settings,
        saveSettings,
        settings_writable,
        musicVolume,
        resetSettings,
        SETTING_GROUPS,
    } from "./settings"
    import GDSlider from "../ui/GDSlider.svelte"
    import GDText from "../ui/GDText.svelte"
    import GDCheckbox from "../ui/GDCheckbox.svelte"
    import GDButton from "../ui/GDButton.svelte"
    import FramePanel from "../ui/FramePanel.svelte"

    const TABS = [...SETTING_GROUPS, "Audio"]
    const HINTS: Record<string, string> = {
        Information: "What the editor tells you about the objects around you.",
        "Game view": "How the level looks while you build.",
        Playtest: "Rules of the playtest (the play button on the left).",
        Interface: "Menus and buttons.",
        Audio: "Sound of the editor.",
    }

    let settingsOpen = false
    let tab = TABS[0]

    const toggle = (key: string, value: boolean, event: Event) => {
        settings[key].enabled = value
        settings_writable.update((s) => s)
        saveSettings()
        settings[key].cb && settings[key].cb(event)
    }
</script>

<svelte:window
    on:keydown={(e) => {
        if (e.key === "Escape") settingsOpen = false
    }}
/>

<div class="all">
    <button
        class="corner_btn right invis_button wiggle_button"
        style="--col: 0"
        aria-label="Settings"
        on:click={() => (settingsOpen = true)}
    >
        <img draggable="false" src="/ui/corner/settings.png" alt="" />
    </button>

    {#if settingsOpen}
        <!-- svelte-ignore a11y-click-events-have-key-events -->
        <div class="overlay" on:click|self={() => (settingsOpen = false)}>
            <FramePanel width="min(900px, 100%)" dim={0.7}>
                <div class="settings_panel">
                    <div class="title">
                        <GDText font="gold" text="Options" size={38} />
                    </div>

                    <div class="body">
                        <div class="tabs_col">
                            {#each TABS as name}
                                <GDButton
                                    label={name}
                                    color={tab === name ? "green" : "purple"}
                                    textSize={20}
                                    on:click={() => (tab = name)}
                                />
                            {/each}
                        </div>

                        <div class="pane">
                            <div class="hint">
                                <GDText font="chat" text={HINTS[tab] ?? ""} size={22} />
                            </div>
                            {#if tab === "Audio"}
                                <GDText font="gold" text="Music volume" size={26} />
                                <div class="slider_row">
                                    <GDSlider
                                        value={$musicVolume}
                                        on:input={(e) => ($musicVolume = Math.round(e.detail * 100) / 100)}
                                    />
                                </div>
                            {:else}
                                <div class="options">
                                    {#each Object.keys(settings).filter((k) => settings[k].group === tab) as key}
                                        <GDCheckbox
                                            label={settings[key].label.trim()}
                                            checked={$settings_writable[key].enabled}
                                            on:toggle={(e) => toggle(key, e.detail, e)}
                                        />
                                    {/each}
                                </div>
                            {/if}
                        </div>
                    </div>

                    <div class="footer">
                        <GDButton label="Reset" color="red" textSize={22} on:click={resetSettings} />
                        <GDButton label="Close" color="green" on:click={() => (settingsOpen = false)} />
                    </div>
                </div>
            </FramePanel>
        </div>
    {/if}
</div>

<style>
    .all {
        position: absolute;
        width: 100%;
        height: 100vh;
        height: 100dvh;
        pointer-events: none;
        z-index: 40;
    }
    .all * {
        pointer-events: auto;
    }
    .overlay {
        position: fixed;
        inset: 0;
        width: 100%;
        height: 100vh;
        height: 100dvh;
        box-sizing: border-box;
        overflow: hidden;
        z-index: 60;
        background: transparent;
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 12px;
    }
    @media (max-width: 640px) {
        .overlay {
            padding: 0;
        }
        .body {
            flex-direction: column;
        }
        .tabs_col {
            flex-direction: row !important;
            flex-wrap: wrap;
            justify-content: center;
            width: 100% !important;
        }
    }
    .settings_panel {
        width: 100%;
        padding: 4px 0 8px;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
    }
    .title {
        padding-top: 4px;
    }
    .body {
        width: 100%;
        display: flex;
        gap: 16px;
        padding: 0 12px;
        box-sizing: border-box;
        max-height: 60vh;
    }
    .tabs_col {
        display: flex;
        flex-direction: column;
        gap: 8px;
        width: 190px;
        flex: 0 0 auto;
        align-items: stretch;
    }
    .pane {
        flex: 1 1 auto;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 10px;
        overflow-y: auto;
        padding: 4px 6px;
        border-radius: 6px;
        background: rgba(0, 0, 0, 0.28);
    }
    .hint {
        opacity: 0.8;
    }
    .options {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }
    .slider_row {
        width: min(440px, 100%);
        padding: 0 28px 0 0;
        box-sizing: border-box;
    }
    .footer {
        display: flex;
        gap: 16px;
        padding-bottom: 4px;
    }
</style>
