<script lang="ts">
    import FramePanel from "./FramePanel.svelte"
    import GDText from "./GDText.svelte"
    import GDButton from "./GDButton.svelte"
    import { appReady } from "../editor/app"
    import { UPDATE_LOG } from "../updatelog"

    const SEEN_KEY = "gdplace_updatelog_seen"
    const latest = UPDATE_LOG[0]?.version ?? ""

    let isOpen = false
    let seen = ""
    try {
        seen = localStorage.getItem(SEEN_KEY) ?? ""
    } catch {}
    $: unread = latest !== "" && seen !== latest

    const openLog = () => {
        isOpen = true
        seen = latest
        try {
            localStorage.setItem(SEEN_KEY, latest)
        } catch {}
    }
    const closeLog = () => {
        isOpen = false
    }
</script>

<svelte:window
    on:keydown={(e) => {
        if (e.key === "Escape") isOpen = false
    }}
/>

{#if $appReady}
    <div class="all">
        <button
            class="corner_btn left invis_button wiggle_button"
            style="--row: 1"
            aria-label="Update log"
            on:click={openLog}
        >
            <img draggable="false" src="/ui/corner/updatelog.png" alt="" />
            {#if unread}
                <img class="badge" draggable="false" src="/ui/corner/exMark.png" alt="" aria-hidden="true" />
            {/if}
        </button>

        {#if isOpen}
            <!-- svelte-ignore a11y-click-events-have-key-events -->
            <div class="overlay" on:click|self={closeLog}>
                <GDPanel variant="blue" fit={false} width="min(560px, 100%)">
                    <div class="panel">
                        <div class="title">
                            <GDText font="gold" text="Update Log" size={38} />
                        </div>

                        <div class="list">
                            {#each UPDATE_LOG as entry, i}
                                <section class="entry">
                                    <div class="head">
                                        <GDText font="gold" text={`v${entry.version}`} size={30} />
                                        {#if i === 0}
                                            <span class="new">Latest</span>
                                        {/if}
                                    </div>
                                    <div class="sub">
                                        <span class="entry_title">{entry.title}</span>
                                        <span class="entry_date">{entry.date}</span>
                                    </div>
                                    <ul>
                                        {#each entry.changes as change}
                                            <li>{change}</li>
                                        {/each}
                                    </ul>
                                </section>
                            {/each}
                        </div>

                        <div class="close">
                            <GDButton
                                label="Close"
                                color="green"
                                width={160}
                                on:click={closeLog}
                            />
                        </div>
                    </div>
                </GDPanel>
            </div>
        {/if}
    </div>
{/if}

<style>
    /* no box and no stacking context of its own: the button sits at the shared corner level and can never
       cover the Settings / login / Admin windows. Only its own window (.overlay) is on top. */
    .all {
        display: contents;
    }
    .all * {
        pointer-events: auto;
    }

    /* shown while the newest entry has not been opened yet. */
    /* GD's exMark_001 sprite (GJ_GameSheet03) instead of a number / "!" in a circle */
    .corner_btn > img.badge {
        position: absolute;
        top: -6px;
        right: -4px;
        width: auto;
        height: 46%;
        object-fit: contain;
        pointer-events: none;
        filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.6));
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
    }

    .panel {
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
    .list {
        width: 100%;
        max-height: min(52vh, 440px);
        overflow-y: auto;
        overflow-x: hidden;
        padding: 0 16px;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 14px;
        touch-action: pan-y;
        -webkit-overflow-scrolling: touch;
    }
    .entry {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }
    .entry + .entry {
        padding-top: 14px;
        border-top: 2px solid #ffffff22;
    }
    .head {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    .new {
        padding: 2px 8px 1px;
        border: 2px solid #000;
        border-radius: 9px;
        background: #5bd62f;
        color: #fff;
        font: 13px/1.2 Pusab, ChatFont, sans-serif;
        -webkit-text-stroke: 0.8px #000;
        paint-order: stroke fill;
    }
    .sub {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 4px 12px;
        font-family: ChatFont, Cabin, sans-serif;
        text-shadow: 0 1px 2px #000;
    }
    .entry_title {
        color: #fff;
        font-size: 17px;
    }
    .entry_date {
        color: #ffffffaa;
        font-size: 14px;
    }
    ul {
        list-style: none;
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-top: 4px;
    }
    /* the bullet is an inline box inside the first line, so it follows the text itself (not a guessed offset) */
    li {
        padding-left: 18px;
        text-indent: -18px;
        color: #fff;
        font-family: ChatFont, Cabin, sans-serif;
        font-size: 16px;
        line-height: 1.35;
        text-shadow: 0 1px 2px #000;
    }
    li::before {
        content: "";
        display: inline-block;
        box-sizing: border-box;
        width: 8px;
        height: 8px;
        margin-right: 10px;
        vertical-align: middle;
        position: relative;
        top: -1px;
        background: #ffd21f;
        border: 1.5px solid #000;
        transform: rotate(45deg);
    }
    .close {
        padding-bottom: 4px;
    }
</style>
