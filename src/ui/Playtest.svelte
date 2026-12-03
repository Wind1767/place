<script lang="ts">
	// Playtest button (left column of corner buttons) + full-screen player. The game is the Web Dashers engine,
	// running in an iframe from /playtest/playtest.html; it gets the level through postMessage.
	import { pixiApp } from "../editor/app"
	import { buildPlaytestLevel } from "../editor/playtest"
	import { currentUserData } from "../backend/auth"
	import { toastErrorTheme } from "../const"
	import { vec } from "../utils/vector"
	import { toast } from "./notify"
	import GDButton from "./GDButton.svelte"

	let isOpen = false
	let busy = false
	let level = ""
	let frame: HTMLIFrameElement | null = null

	// admins use row 2, so everybody else gets that row and admins the next one
	$: row = $currentUserData?.data?.admin ? 3 : 2

	const close = () => {
		isOpen = false
		level = ""
	}

	const start = async () => {
		const n = pixiApp?.editorNode
		if (!n || busy) return
		busy = true
		try {
			// start where the left edge of the screen is
			const startX = Math.max(0, n.toWorld(vec(0, 0), pixiApp.canvasSize()).x)
			const res = await buildPlaytestLevel(startX)
			if (!res.count) {
				toast.push("There is nothing to play from here. Move the camera to where objects are.", toastErrorTheme)
				return
			}
			level = res.level
			isOpen = true
		} catch (e) {
			toast.push("Could not load the level for the playtest", toastErrorTheme)
		} finally {
			busy = false
		}
	}

	const onMessage = (e: MessageEvent) => {
		if (!isOpen || !frame || e.source !== frame.contentWindow || e.origin !== location.origin) return
		if (e.data?.type === "gdplace-playtest-ready") {
			frame.contentWindow?.postMessage({ type: "gdplace-playtest", level }, location.origin)
		} else if (e.data?.type === "gdplace-playtest-exit") {
			close()
		}
	}
</script>

<svelte:window on:message={onMessage} />

<button
	class="corner_btn left invis_button wiggle_button"
	style="--row: {row}"
	aria-label="Playtest"
	title="Playtest from the left edge of the screen"
	disabled={busy}
	on:click={start}
>
	<img draggable="false" src="/ui/corner/playtest.png" alt="" />
</button>

{#if isOpen}
	<div class="playtest_overlay">
		<iframe
			bind:this={frame}
			class="playtest_frame"
			title="Playtest"
			src="/playtest/playtest.html"
			allow="autoplay"
			on:load={() => frame?.focus()}
		/>
		<div class="playtest_close">
			<GDButton color="red" label="Close" textSize={22} on:click={close} />
		</div>
	</div>
{/if}

<style>
	.playtest_overlay {
		position: fixed;
		inset: 0;
		z-index: 80; /* above Settings (40), login (50) and the other overlays (60) */
		background: #000;
	}
	.playtest_frame {
		width: 100%;
		height: 100%;
		border: 0;
		display: block;
	}
	.playtest_close {
		position: absolute;
		top: calc(env(safe-area-inset-top, 0px) + 10px);
		left: calc(env(safe-area-inset-left, 0px) + 10px);
		opacity: 0.85;
	}
</style>
