<script lang="ts">
    // Settings window in the style of the Geometry Dash options screen: categories on the left (the active one is
    // green), the options of the chosen category on the right, Reset / Close at the bottom.
    import {
        settings,
        saveSettings,
        settings_writable,
        musicVolume,
        guiScale,
        GUI_SCALE_MIN,
        SETTING_GROUPS,
    } from "./settings"
    import GDSlider from "../ui/GDSlider.svelte"
    import GDText from "../ui/GDText.svelte"
    import GDCheckbox from "../ui/GDCheckbox.svelte"
    import GDButton from "../ui/GDButton.svelte"
    import GDPanel from "../ui/GDPanel.svelte"

    const TABS = ["Gameplay", "Visual", "Editor", "Audio", "Other"]
    let settingsOpen = false
    let tab = TABS[0]
    let infoText: string | null = null // the text of the open "i" popup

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
            <GDPanel variant="blue" fit={true} width="min(700px, 100%)">
                <div class="gd_options">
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
                                    <div class="gd_item">
                                        <button class="gd_info" aria-label="Info" on:click={() => (infoText = settings[key].info ?? "")}>
                                            <img draggable="false" alt="" src="/ui/panel/info.png" />
                                        </button>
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
                                    </div>
                                {/each}
                            </div>
                            {#if tab === "Visual"}
                                <div class="gd_row_label">GUI scale: {Math.round($guiScale * 100)}%</div>
                                <div class="slider_row">
                                    <GDSlider
                                        value={($guiScale - GUI_SCALE_MIN) / (1 - GUI_SCALE_MIN)}
                                        on:input={(e) => ($guiScale = Math.round((GUI_SCALE_MIN + e.detail * (1 - GUI_SCALE_MIN)) * 20) / 20)}
                                    />
                                </div>
                            {/if}
                        {/if}
                    </div>

                </div>

                <!-- the green X sits on the top-left corner of the window, half outside, like in the game -->
                <button slot="corner" class="gd_close invis_button wiggle_button" aria-label="Close" on:click={() => (settingsOpen = false)}>
                    <img draggable="false" src="/ui/Close.png" alt="" />
                </button>

                {#if infoText !== null}
                    <!-- svelte-ignore a11y-click-events-have-key-events -->
                    <div class="gd_alert_back" on:click|self={() => (infoText = null)}>
                        <GDPanel variant="brown" width="min(420px, 90%)">
                            <div class="gd_alert">
                                <div class="gd_alert_title">Info</div>
                                <div class="gd_alert_text">{infoText}</div>
                                <GDButton label="OK" color="green" on:click={() => (infoText = null)} />
                            </div>
                        </GDPanel>
                    </div>
                {/if}
            </GDPanel>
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
        --ui-zoom: 0.75; /* the window already scales with the screen (--g) */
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
            padding: 20px;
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
        width: min(calc(68 * var(--g, 6.4px)), 100%);
        padding: 0 calc(4.4 * var(--g, 6.4px)) 0 0;
        box-sizing: border-box;
    }
    .footer {
        display: flex;
        gap: 16px;
        padding-bottom: 4px;
    }

    /* ---------- GD options window: blue-grey panel, tabs on top, two columns of checkboxes ---------- */
    .gd_options {
        --g: min(1dvh, 0.563vw); /* GD unit: portrait phones no longer blow the window up */
        --slider-h: calc(5 * var(--g));
        --slider-w: calc(68 * var(--g));
        position: relative;
        /* only as big as its content: the window used to be a fixed 400 x 278 with a lot of empty room */
        width: calc(104 * var(--g));
        max-width: 100%;
        min-height: calc(56 * var(--g)); /* the tallest tab (Visual) fits without the window jumping between tabs */
        display: flex;
        flex-direction: column;
        gap: calc(1 * var(--g));
    }
    .gd_close {
        --g: min(1dvh, 0.563vw);
        position: absolute;
        /* the centre of the X sits on the corner of the frame: half of it outside the window */
        top: calc(var(--bw, 24px) * -1 - 4.2 * var(--g));
        left: calc(var(--bw, 24px) * -1 - 4.2 * var(--g));
        width: calc(9.5 * var(--g));
        height: calc(9.8 * var(--g));
        z-index: 3;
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
        gap: calc(1.4 * var(--g));
        padding: calc(0.6 * var(--g)) 0 calc(0.8 * var(--g));
    }
    /* category buttons: GJ_button_05 (idle) / GJ_button_02 (selected), 9-sliced like the Web Dashers Options popup */
    .gd_tabbtn {
        --bw: calc(2.4 * var(--g));
        padding: calc(0.3 * var(--g)) calc(1.2 * var(--g)) 0;
        min-height: calc(5.6 * var(--g));
        font-family: Pusab, Cabin, sans-serif;
        font-size: max(11px, calc(2.7 * var(--g)));
        line-height: 1.2;
        color: #fff;
        text-shadow: calc(-0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(-0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000;
        background: none;
        border: var(--bw) solid transparent;
        border-image: url(/ui/panel/GJ_button_05.png) 24 fill / var(--bw) stretch;
        cursor: pointer;
        transition: transform 0.45s cubic-bezier(0.3, 1.9, 0.5, 0.95);
    }
    .gd_tabbtn:active {
        transform: scale(1.12);
        transition: transform 0.1s ease-out;
    }
    .gd_tabbtn.active {
        border-image-source: url(/ui/panel/GJ_button_02.png);
    }
    .gd_pane {
        flex: 1;
        padding: calc(1 * var(--g)) calc(2 * var(--g)) 0;
    }
    .gd_grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        grid-auto-rows: calc(10.5 * var(--g));
        column-gap: calc(3 * var(--g));
    }
    .gd_item {
        position: relative;
        display: flex;
        align-items: center;
    }
    .gd_info {
        position: absolute;
        top: 0;
        left: 0;
        width: calc(3.6 * var(--g));
        height: calc(3.6 * var(--g));
        padding: 0;
        border: 0;
        background: none;
        cursor: pointer;
        z-index: 1;
    }
    .gd_info img {
        width: 100%;
        height: 100%;
        display: block;
    }
    .gd_check {
        display: flex;
        align-items: center;
        gap: calc(1.8 * var(--g));
        margin-left: calc(2.6 * var(--g));
        padding: 0;
        background: none;
        border: 0;
        cursor: pointer;
        text-align: left;
    }
    .gd_check:active img {
        transform: scale(1.2);
        transition: transform 0.1s ease-out;
    }
    .gd_check img {
        transition: transform 0.45s cubic-bezier(0.3, 1.9, 0.5, 0.95);
        width: calc(6.2 * var(--g));
        height: calc(6.2 * var(--g));
        flex: none;
        object-fit: contain;
    }
    .gd_check span {
        font-family: Pusab, Cabin, sans-serif;
        font-size: max(10px, calc(2.5 * var(--g)));
        line-height: 1.15;
        color: #fff;
        text-shadow: calc(-0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(-0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.3 * var(--g)) calc(0.4 * var(--g)) 0 rgba(0, 0, 0, 0.4);
    }
    .gd_row_label {
        font-family: Pusab, Cabin, sans-serif;
        font-size: max(12px, calc(3 * var(--g)));
        color: #fff;
        text-shadow: calc(-0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(-0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.3 * var(--g)) calc(0.4 * var(--g)) 0 rgba(0, 0, 0, 0.4);
        margin-bottom: calc(1 * var(--g));
    }
    .gd_alert_back {
        --g: min(1dvh, 0.563vw);
        position: absolute;
        inset: 0;
        z-index: 4;
        display: flex;
        justify-content: center;
        align-items: center;
        background: rgba(0, 0, 0, 0.45);
    }
    .gd_alert {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: calc(1.2 * var(--g));
        padding: 0 calc(1 * var(--g)) calc(1 * var(--g));
        text-align: center;
    }
    .gd_alert_title {
        font-family: Pusab, Cabin, sans-serif;
        font-size: max(14px, calc(3.6 * var(--g)));
        color: #fff;
        text-shadow: calc(-0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(-0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.3 * var(--g)) calc(0.4 * var(--g)) 0 rgba(0, 0, 0, 0.4);
    }
    .gd_alert_text {
        font-family: Cabin, Helvetica, sans-serif;
        font-size: max(12px, calc(2.6 * var(--g)));
        color: #fff;
    }
    .gd_footer {
        display: flex;
        justify-content: center;
    }
</style>
