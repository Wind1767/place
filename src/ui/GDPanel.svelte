<!-- GD popup background: a 9-slice sprite (GJ_square05 recoloured #505769, or GJ_square01 brown) that is only as big as
     its content. Add items and the background grows, remove them and it shrinks. `width` is only a maximum.
     When the content is taller than the screen the content scrolls inside the panel. -->
<script lang="ts">
    import { gdPopIn, gdPopOut } from "./gdAnim"
    export let variant: "blue" | "brown" = "blue"
    export let width = "min(900px, 100%)" // maximum width
    export let fit = true // true: as wide as the content (up to `width`); false: always `width`
    // fixed size in Geometry Dash units (the game screen is 320 units tall). When set, the panel never grows or shrinks:
    // its content scrolls inside. Example: the Options window is 341 x 160.
    export let w: number | null = null
    export let h: number | null = null
    export let noScroll = false
    // Web Dashers popup frame (GJ_square67) for windows, GJ_square01 (brown) for the login popups
    $: src = variant === "brown" ? "/ui/panel/GJ_square01.png" : "/ui/panel/GJ_square67.png"
    // solid colour under the sprite (same trick as GDBrowser): if a hairline gap ever appears between two slices, the
    // panel colour shows through instead of the page behind it
    $: fill = variant === "brown" ? "#995533" : "#3f4452"
</script>

<div
    class="gdpanel"
    class:fit
    class:fixed={w !== null && h !== null}
    class:open={noScroll}
    style:--max={width}
    style:--w={w}
    style:--h={h}
    style:--src="url({src})"
    style:--fill={fill}
    in:gdPopIn
    out:gdPopOut
>
    <div class="inner"><slot /></div>
    <slot name="corner" />
</div>

<style>
    .gdpanel {
        position: relative;
        box-sizing: border-box;
        width: var(--max);
        max-width: 100%;
        max-height: calc(100dvh - 16px);
        display: flex;
        flex-direction: column;
        /* The border is a whole number of pixels (3.4vh rounded, like GDBrowser's vh units). A fractional
           border width, or a CSS zoom / filter on this element, makes the browser draw hairline gaps between the
           nine slices. So: no zoom and no filter here. */
        --bw: max(14px, round(calc(3.4vh * var(--ui-zoom, 1)), 1px));
        border: var(--bw) solid transparent;
        border-image: var(--src) 52 fill / var(--bw) / 0 stretch;
        background-color: var(--fill);
        border-radius: calc(var(--bw) * 0.6);
        color: #fff;
    }
    .gdpanel.fit {
        width: fit-content;
        min-width: min(320px, 100%);
        max-width: min(var(--max), 100%);
    }
    /* one GD unit = the smaller of (screen width / 568) and (screen height / 320) */
    .gdpanel.fixed {
        --u: min(calc(100vw / 568), calc(100dvh / 320));
        width: calc(var(--w) * var(--u));
        height: calc(var(--h) * var(--u));
        width: round(calc(var(--w) * var(--u)), 1px); /* whole pixels: no seams between the slices */
        height: round(calc(var(--h) * var(--u)), 1px);
        min-width: 0;
        max-width: 100%;
        max-height: calc(100dvh - 16px);
    }
    .gdpanel.fixed .inner {
        flex: 1;
    }
    .gdpanel.open .inner {
        overflow: visible; /* fixed windows that never scroll */
    }
    .inner {
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        -webkit-overflow-scrolling: touch;
        padding: 0 4px;
        zoom: var(--ui-zoom, 1); /* content only, never the frame */
    }
</style>
