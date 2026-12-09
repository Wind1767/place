<script lang="ts">
    import { appReady, appError, loadProgress } from "../editor/app"
    import GDText from "./GDText.svelte"
    // Web Dashers loading screen: tinted game background, RobTop logo, title, slider and a random tip
    const TIPS = [
        "Spikes are not your friends. don't forget to jump",
        "Build your own levels using the level editor",
        "Can you beat them all?",
        "Here be dragons...",
        "Pro tip: Don't crash",
        "The spikes whisper to me...",
        "Looking for pixels",
        "What if the spikes are the good guys?",
        "Pro tip: Jump",
        "Does anyone even read this?",
        "Waiting for planets to align",
        "Where did I put that coin...",
        "Loading the progressbar",
        "Hiding secrets",
        "Drawing pretty pictures",
        "Counting to 1337",
        "It's all in the timing",
        "Fake spikes are fake",
        "Loading will be finished... soon",
    ]
    const tip = TIPS[Math.floor(Math.random() * TIPS.length)]
    let innerHeight = 640
    $: u = innerHeight / 640
</script>

<svelte:window bind:innerHeight />

{#if !$appReady}
    <div class="loading_screen" style:--u="{u}px">
        <div class="bg" />
        {#if $appError}
            <div class="loading_error">
                Could not initialise the map:<br />{$appError}
            </div>
        {:else}
            <img class="robtop" src="/ui/load_robtop.png" alt="" draggable="false" />
            <img class="title" src="/logo.png" alt="gd/place" draggable="false" />
            <div class="slider">
                <div class="fill" style:width="{($loadProgress / 100) * 380 * u}px" />
                <img class="groove" src="/ui/load_groove.png" alt="" draggable="false" />
            </div>
            <div class="tip"><GDText font="gold" text={tip} size={Math.round(40 * u)} /></div>
        {/if}
    </div>
{/if}

<style>
    .loading_screen {
        position: fixed;
        inset: 0;
        z-index: 9000; /* above the editor, settings, login and admin UI */
        overflow: hidden;
        background: #0066ff;
        color: white;
        font-family: sans-serif;
    }
    .bg {
        position: absolute;
        inset: 0;
        background: url(/ui/load_bg.png) center / cover no-repeat;
    }
    .bg::after {
        content: "";
        position: absolute;
        inset: 0;
        background: #0066ff;
        mix-blend-mode: multiply;
    }
    .robtop {
        position: absolute;
        left: 50%;
        top: calc(50% - 120 * var(--u));
        width: calc(296 * 0.8 * var(--u));
        transform: translate(-50%, -50%);
    }
    .title {
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: calc(420 * var(--u));
        image-rendering: pixelated;
    }
    .slider {
        position: absolute;
        left: calc(50% - 210 * var(--u));
        top: calc(50% + 110 * var(--u));
        width: calc(420 * var(--u));
        height: calc(32 * var(--u));
        transform: translateY(-50%);
    }
    .fill {
        position: absolute;
        left: calc(5 * var(--u));
        top: calc(7 * var(--u));
        height: calc(14 * var(--u));
        background: url(/ui/load_bar.png) repeat-x left center / auto 100%;
    }
    .groove {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
    }
    .tip {
        position: absolute;
        left: 50%;
        top: calc(50% + 187 * var(--u));
        transform: translate(-50%, -50%);
        white-space: nowrap;
    }
    .loading_error {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        color: #ff6b6b;
        text-align: center;
        padding: 24px;
        word-break: break-word;
    }
</style>
