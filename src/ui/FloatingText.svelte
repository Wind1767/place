<script lang="ts">
    import { onDestroy, onMount } from "svelte"
    import { pixiApp } from "../editor/app"
    import { vec } from "../utils/vector"
    import { floaters, FLOAT_MS, type Floater } from "./floatText"
    import UserBadge from "./UserBadge.svelte"
    import { settings_writable } from "../settings/settings"

    // screen position of every floating text, refreshed each frame while there is something to show
    let pos: Record<number, { x: number; y: number }> = {}
    let raf = 0

    const MARGIN = 70

    function update() {
        raf = 0
        const n = pixiApp?.editorNode
        const canvas = pixiApp?.canvas
        if (n && canvas && $floaters.length) {
            const rect = canvas.getBoundingClientRect()
            const size = pixiApp.canvasSize()
            const next: typeof pos = {}
            for (const f of $floaters) {
                const s = n.toScreen(vec(f.wx, f.wy), size)
                next[f.id] = {
                    x: Math.min(window.innerWidth - MARGIN, Math.max(MARGIN, rect.left + s.x)),
                    y: Math.min(window.innerHeight - MARGIN, Math.max(MARGIN, rect.top + s.y)),
                }
            }
            pos = next
        }
        if ($floaters.length) raf = requestAnimationFrame(update)
    }

    // start the frame loop when the first text appears
    $: if ($floaters.length && !raf && typeof window !== "undefined") raf = requestAnimationFrame(update)

    onDestroy(() => {
        if (raf) cancelAnimationFrame(raf)
    })

    const label = (f: Floater) => `${f.verb}${f.count > 1 ? ` ${f.count}` : ""} by `
</script>

{#each $floaters as f (f.id)}
    {#if pos[f.id] && $settings_writable.showFloaters?.enabled !== false}
        <div class="spot" style="left:{pos[f.id].x}px; top:{pos[f.id].y + f.dy}px">
            <div class="float" style="animation-duration:{FLOAT_MS}ms">
                <span class="verb">{label(f)}</span><span class="name_badge"><UserBadge badge={f.badge} /><span class="who" style={f.css}>{f.name}</span></span>
            </div>
        </div>
    {/if}
{/each}

<style>
    .spot {
        position: fixed;
        z-index: 12;
        width: 0;
        height: 0;
        pointer-events: none;
    }
    .float {
        position: absolute;
        left: 0;
        top: 0;
        white-space: nowrap;
        font-family: Pusab, Cabin, sans-serif;
        font-size: clamp(16px, 2.2vmin, 24px);
        color: #fff;
        /* drop-shadow (not text-stroke) so it also works around gradient-filled names */
        filter: drop-shadow(0 0 2px #000) drop-shadow(0 2px 3px rgba(0, 0, 0, 0.7));
        transform: translate(-50%, -50%);
        opacity: 0;
        animation-name: float_up;
        animation-timing-function: ease-out;
        animation-fill-mode: forwards;
    }
    .who {
        display: inline-block; /* keeps the gradient box tight around the name */
    }
    @media (prefers-reduced-motion: reduce) {
        .float {
            animation-name: float_fade;
        }
    }
    @keyframes float_fade {
        0%,
        70% {
            opacity: 1;
        }
        100% {
            opacity: 0;
        }
    }
    @keyframes float_up {
        0% {
            opacity: 0;
            transform: translate(-50%, -30%) scale(0.85);
        }
        12% {
            opacity: 1;
            transform: translate(-50%, -60%) scale(1);
        }
        60% {
            opacity: 1;
        }
        100% {
            opacity: 0;
            transform: translate(-50%, -260%) scale(1);
        }
    }
</style>
