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
            <div class="gd_options">
                <button class="gd_close invis_button wiggle_button" aria-label="Close" on:click={() => (settingsOpen = false)}>
                    <img draggable="false" src="/ui/Close.png" alt="" />
                </button>

                <div class="gd_tabs">
                    {#each TABS as name}
                        <button class="gd_tabbtn" class:active={tab === name} on:click={() => (tab = name)}>{name}</button>
                    {/each}
                </div>

                <div class="gd_pane">
                    {#if tab === "Audio"}
                        <div class="gd_row_label">Music volume</div>
                        <div class="slider_row">
                            <GDSlider
                                value={$musicVolume}
                                on:input={(e) => ($musicVolume = Math.round(e.detail * 100) / 100)}
                            />
                        </div>
                    {:else}
                        <div class="gd_grid">
                            {#each Object.keys(settings).filter((k) => settings[k].group === tab) as key}
                                <button
                                    class="gd_check"
                                    role="checkbox"
                                    aria-checked={$settings_writable[key].enabled}
                                    on:click={(e) => toggle(key, !$settings_writable[key].enabled, e)}
                                >
                                    <img
                                        draggable="false"
                                        alt=""
                                        src={$settings_writable[key].enabled ? "/ui/CheckboxON.png" : "/ui/CheckboxOFF.png"}
                                    />
                                    <span>{settings[key].label.trim()}</span>
                                </button>
                            {/each}
                        </div>
                    {/if}
                </div>

                <div class="gd_footer">
                    <GDButton label="Reset" color="red" textSize={20} on:click={resetSettings} />
                </div>
            </div>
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

    /* ---------- GD options window: blue-grey panel, tabs on top, two columns of checkboxes ---------- */
    .gd_options {
        position: relative;
        width: min(900px, 100%);
        max-height: 92%;
        display: flex;
        flex-direction: column;
        gap: 14px;
        padding: 10px 14px 10px;
        box-sizing: border-box;
        /* GJ_square05 (9-slice, corner 52px of 160) recoloured to #505769, like the game does */
        border: 26px solid transparent;
        border-image: url(/ui/panel/square05_505769.png) 52 fill / 26px / 0 stretch;
        filter: drop-shadow(0 6px 10px rgba(0, 0, 0, 0.6));
    }
    .gd_close {
        position: absolute;
        top: -22px;
        left: -22px;
        width: 62px;
        height: 64px;
        z-index: 2;
        cursor: pointer;
    }
    .gd_close img {
        width: 100%;
        height: 100%;
        object-fit: contain;
    }
    .gd_tabs {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 8px;
    }
    .gd_tabbtn {
        padding: 0 6px;
        font-family: Pusab, Cabin, sans-serif;
        font-size: 18px;
        color: #fff;
        -webkit-text-stroke: 2px #000;
        paint-order: stroke fill;
        border: 13px solid transparent;
        border-image: url(/ui/panel/GJ_button_05.png) 26 fill / 13px / 0 stretch;
        background: none;
        cursor: pointer;
    }
    .gd_tabbtn.active {
        border-image-source: url(/ui/panel/GJ_button_02.png);
    }
    .gd_pane {
        overflow-y: auto;
        padding: 6px 10px;
        min-height: 120px;
    }
    .gd_grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr));
        gap: 8px 24px;
    }
    .gd_check {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 2px 0;
        background: none;
        border: 0;
        cursor: pointer;
        text-align: left;
    }
    .gd_check img {
        width: 46px;
        height: 46px;
        flex: none;
        object-fit: contain;
    }
    .gd_check span {
        font-family: Pusab, Cabin, sans-serif;
        font-size: 18px;
        color: #fff;
        -webkit-text-stroke: 2px #000;
        paint-order: stroke fill;
    }
    .gd_row_label {
        font-family: Pusab, Cabin, sans-serif;
        font-size: 20px;
        color: #fff;
        -webkit-text-stroke: 2px #000;
        paint-order: stroke fill;
        margin-bottom: 8px;
    }
    .gd_footer {
        display: flex;
        justify-content: center;
    }
</style>
