<script lang="ts">
	// Playtest buttons (left column of corner buttons). The game runs right in the editor (src/editor/playtestRun.ts):
	// play starts it, pressing the same button again pauses / resumes, the button next to it ends it.
	// Keyboard: A / D or the arrow keys move, W / Up / Space or a click / tap anywhere jumps. Touch screens also get
	// two move buttons.
	import { onDestroy } from "svelte"
	import { currentUserData } from "../backend/auth"
	import { Playtest, type PlaytestState } from "../editor/playtestRun"

	let state: PlaytestState = "idle"
	const game = new Playtest(() => (state = "idle"))
	const touch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches

	// admins use row 2, so everybody else gets that row and admins the next one
	$: row = $currentUserData?.data?.admin ? 3 : 2

	const main = () => {
		if (state === "idle") {
			game.start()
			state = game.state
		} else {
			game.pause(state === "running")
			state = game.state
		}
	}
	const end = () => game.stop()

	const KEYS: Record<string, "left" | "right" | "jump"> = {
		a: "left", arrowleft: "left", d: "right", arrowright: "right", w: "jump", arrowup: "jump", " ": "jump",
	}
	const onKey = (e: KeyboardEvent, down: boolean) => {
		if (state === "idle") return
		if (e.key === "Escape" && down) return end()
		const k = KEYS[e.key.toLowerCase()]
		if (!k) return
		e.preventDefault()
		e.stopImmediatePropagation()
		if (k === "jump") down ? game.pressJump() : (game.jump = false)
		else game[k] = down
	}
	const kd = (e: KeyboardEvent) => onKey(e, true)
	const ku = (e: KeyboardEvent) => onKey(e, false)
	if (typeof window !== "undefined") {
		window.addEventListener("keydown", kd, true)
		window.addEventListener("keyup", ku, true)
	}
	onDestroy(() => {
		window.removeEventListener("keydown", kd, true)
		window.removeEventListener("keyup", ku, true)
		game.stop()
	})

	const hold = (side: "left" | "right", on: boolean) => (e: Event) => {
		e.stopPropagation()
		game[side] = on
	}
</script>

<button
	class="corner_btn left invis_button wiggle_button keep"
	class:above={state !== "idle"}
	style="--row: {row}"
	aria-label={state === "running" ? "Pause" : state === "paused" ? "Resume" : "Playtest"}
	title={state === "running" ? "Pause" : state === "paused" ? "Resume" : "Playtest from the left edge of the screen"}
	on:click={main}
>
	<img
		draggable="false"
		src={state === "running" ? "/ui/corner/playtest_pause.png" : "/ui/corner/playtest.png"}
		alt=""
	/>
</button>

{#if state !== "idle"}
	<button
		class="corner_btn left above invis_button wiggle_button second keep"
		style="--row: {row}"
		aria-label="End playtest"
		title="End the playtest"
		on:click={end}
	>
		<img draggable="false" src="/ui/corner/playtest_stop.png" alt="" />
	</button>

	<!-- clicking or tapping anywhere jumps; it also keeps the editor underneath from being touched -->
	<div
		class="playtest_layer"
		on:pointerdown|preventDefault={() => state === "running" && game.pressJump()}
		on:pointerup={() => (game.jump = false)}
		on:pointercancel={() => (game.jump = false)}
		on:wheel|preventDefault|stopPropagation
		on:contextmenu|preventDefault
	>
		{#if touch && state === "running"}
			<button class="move left_move" aria-label="Move left"
				on:pointerdown|preventDefault={hold("left", true)} on:pointerup={hold("left", false)}
				on:pointercancel={hold("left", false)} on:pointerleave={hold("left", false)}>
				<img draggable="false" src="/ui/pbtn_move.png" alt="" />
			</button>
			<button class="move right_move" aria-label="Move right"
				on:pointerdown|preventDefault={hold("right", true)} on:pointerup={hold("right", false)}
				on:pointercancel={hold("right", false)} on:pointerleave={hold("right", false)}>
				<img draggable="false" src="/ui/pbtn_move.png" alt="" />
			</button>
		{/if}
	</div>
{/if}

<style>
	/* same size as every other corner button; pops in with the Geometry Dash elastic bounce */
	.corner_btn > img {
		animation: pt_pop 0.45s linear backwards;
	}
	@keyframes pt_pop {
		0% { transform: scale(0); opacity: 0; }
		30% { transform: scale(1.25); opacity: 1; animation-timing-function: ease-in-out; }
		55% { transform: scale(0.88); }
		78% { transform: scale(1.06); }
		100% { transform: scale(1); }
	}
	@media (prefers-reduced-motion: reduce) {
		.corner_btn > img { animation: none; }
	}
	.playtest_layer {
		position: fixed;
		inset: 0;
		z-index: 80; /* above the editor UI, below the stop / pause buttons */
		touch-action: none;
		user-select: none;
	}
	.above {
		z-index: 90;
	}
	.playtest_layer {
		--mv: clamp(52px, calc(100 * var(--u)), 72px);
	}
	.move {
		position: absolute;
		bottom: calc(env(safe-area-inset-bottom, 0px) + 16px);
		width: var(--mv);
		padding: 0;
		border: 0;
		background: none;
		opacity: 0.75;
		touch-action: none;
	}
	.move img {
		width: 100%;
		display: block;
		pointer-events: none;
	}
	.left_move {
		left: calc(env(safe-area-inset-left, 0px) + 16px);
	}
	/* the arrow in the file points left; the right button is the same arrow mirrored */
	.right_move {
		left: calc(env(safe-area-inset-left, 0px) + 16px + var(--mv) + 12px);
	}
	.right_move img {
		transform: scaleX(-1);
	}
</style>
