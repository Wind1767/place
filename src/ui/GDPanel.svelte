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
    $: src = variant === "brown" ? "/ui/panel/GJ_square01.png" : "/ui/panel/square05_505769.png"
</script>

<div
    class="gdpanel"
    class:fit
    class:fixed={w !== null && h !== null}
    style:--max={width}
    style:--w={w}
    style:--h={h}
    style:--src="url({src})"
    in:gdPopIn
    out:gdPopOut
>
    <div class="inner"><slot /></div>
</div>

<style>
    .gdpanel {
        position: relative;
        box-sizing: border-box;
        width: var(--max);
        max-width: 100%;
        max-height: calc((100dvh - 16px) / var(--ui-zoom, 1));
        zoom: var(--ui-zoom, 1);
        display: flex;
        flex-direction: column;
        border: 26px solid transparent;
        border-image: var(--src) 52 fill / 26px / 0 stretch;
        filter: drop-shadow(0 6px 10px rgba(0, 0, 0, 0.6));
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
        min-width: 0;
        max-width: 100%;
        max-height: calc(100dvh - 16px);
        zoom: 1;
    }
    .gdpanel.fixed .inner {
        flex: 1;
    }
    .inner {
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        -webkit-overflow-scrolling: touch;
        padding: 0 4px;
    }
</style>
