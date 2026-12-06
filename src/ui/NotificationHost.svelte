<script lang="ts">
    import { fade } from "svelte/transition"
    import { notices, toast } from "./notify"
    import { gdPopIn, gdPopOut } from "./gdAnim"
    import GDText from "./GDText.svelte"
    import GDButton from "./GDButton.svelte"

    $: current = $notices[0]
    // Same unit as the other GD panels: g = min(1dvh, 0.563vw), i.e. the screen is ~100g tall.
    // Sizes are written in g with a readable minimum, so desktop and phones keep the same proportions.
    let vw = 800
    let vh = 600
    $: g = Math.min(vh / 100, vw * 0.00563)
    $: titleSize = Math.round(Math.max(26, Math.min(44, g * 6.4)))
    $: bodySize = Math.round(Math.max(18, Math.min(30, g * 4.4)))
    $: btnSize = Math.round(Math.max(24, Math.min(36, g * 5.2)))
    $: k = Math.max(0.62, Math.min(1, g / 5.6)) // frame border scale

    const close = () => {
        if (current) toast.pop(current.id)
    }
</script>

<svelte:window
    bind:innerWidth={vw}
    bind:innerHeight={vh}
    on:keydown={(e) => {
        if (current && (e.key === "Enter" || e.key === "Escape")) {
            e.preventDefault()
            close()
        }
    }}
/>

{#if current}
    {#key current.id}
        <div class="backdrop" transition:fade={{ duration: 160 }}>
            <!-- Use the provided square01_001-hd Geometry Dash notification frame -->
            <div
                class="notif {current.kind}"
                role="alertdialog"
                style="--nk: {k}"
                in:gdPopIn
                out:gdPopOut
            >
                <GDText font="gold" text={current.title} size={titleSize} />
                <GDText
                    font="chat"
                    text={current.msg}
                    size={bodySize}
                    maxWidth={520}
                    align="center"
                />
                <GDButton label="OK" color="green" textSize={btnSize} on:click={close} />
            </div>
        </div>
    {/key}
{/if}

<style>
    .backdrop {
        position: fixed;
        inset: 0;
        z-index: 9500; /* above everything, including the loading screen */
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 20px;
        background: rgba(0, 0, 0, 0.55);
    }
    /* Geometry Dash dialog: the frame is 9-sliced (corners keep their size) and wraps its content. */
    .notif {
        position: relative;
        box-sizing: border-box;
        width: fit-content;
        min-width: min(330px, 88vw);
        max-width: min(640px, 94vw);
        max-height: 92dvh;
        border-style: solid;
        border-width: calc(34px * var(--nk, 1));
        border-image: url("/gd/ui/square01_001-clean.png") 60 fill / calc(34px * var(--nk, 1)) stretch;
        /* flat navy under the slices hides hairline seams */
        background: linear-gradient(#002446, #002446) no-repeat center / calc(100% - 40px) calc(100% - 40px);
        padding: 0 14px 6px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 14px;
        text-align: center;
        isolation: isolate;
    }
    .notif :global(.gdtext) {
        position: relative;
        z-index: 1;
    }
    .notif :global(.gdbtn) {
        flex: 0 0 auto;
        z-index: 1;
    }
</style>
