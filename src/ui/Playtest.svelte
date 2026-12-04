<script lang="ts">
	// Playtest button + pause button (left column of corner buttons) and the full-screen player. The game is the Web
	// Dashers engine, running in an iframe from /playtest/playtest.html; it gets the level through postMessage.
	// While it runs the play button turns into a stop button (GJ_stopEditorBtn_001) and a pause button
	// (GJ_pauseEditorBtn_001) shows up next to it; both stay above the player.
	import { pixiApp } from "../editor/app"
	import { buildPlaytestLevel } from "../editor/playtest"
	import { currentUserData } from "../backend/auth"
	import { toastErrorTheme } from "../const"
	import { vec } from "../utils/vector"
	import { toast } from "./notify"

	let isOpen = false
	let paused = false
	let busy = false
	let level = ""
	let frame: HTMLIFrameElement | null = null

	// admins use row 2, so everybody else gets that row and admins the next one
	$: row = $currentUserData?.data?.admin ? 3 : 2

	const close = () => {
		isOpen = false
		paused = false
		level = ""
	}

	// The engine is copied in at build time (npm run build). If it is missing the server answers with a 404 page or the
	// app itself, which looks like a white screen, so check that the real file is there before opening the player.
	const playtestInstalled = async () => {
		try {
			const res = await fetch("/playtest/playtest.js", { cache: "no-store" })
			return res.ok && (await res.text()).includes("gdplace-playtest")
		} catch {
			return false
		}
	}

	const start = async () => {
		const n = pixiApp?.editorNode
		if (!n || busy) return
		busy = true
		try {
			if (!(await playtestInstalled())) {
				toast.push("Playtest is not installed on this server (it is built by npm run build from Web Dashers).", toastErrorTheme)
				return
			}
			// start where the left edge of the screen is
			const startX = Math.max(0, n.toWorld(vec(0, 0), pixiApp.canvasSize()).x)
			const res = await buildPlaytestLevel(startX)
			if (!res.count) {
				toast.push("There is nothing to play from here. Move the camera to where objects are.", toastErrorTheme)
				return
			}
			level = res.level
			paused = false
			isOpen = true
		} catch (e) {
			toast.push("Could not load the level for the playtest", toastErrorTheme)
		} finally {
			busy = false
		}
	}

	const togglePause = () => {
		paused = !paused
		frame?.contentWindow?.postMessage({ type: "gdplace-playtest-pause", paused }, location.origin)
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
	class:above={isOpen}
	style="--row: {row}"
	aria-label={isOpen ? "Stop playtest" : "Playtest"}
	title={isOpen ? "Stop the playtest" : "Playtest from the left edge of the screen"}
	disabled={busy}
	on:click={isOpen ? close : start}
>
	<img draggable="false" src={isOpen ? "/ui/corner/playtest_stop.png" : "/ui/corner/playtest.png"} alt="" />
</button>

{#if isOpen}
	<button
		class="corner_btn left above invis_button wiggle_button pause_btn"
		style="--row: {row}"
		aria-label={paused ? "Resume playtest" : "Pause playtest"}
		title={paused ? "Resume" : "Pause"}
		on:click={togglePause}
	>
		<img draggable="false" src={paused ? "/ui/corner/playtest.png" : "/ui/corner/playtest_pause.png"} alt="" />
	</button>

	<div class="playtest_overlay">
		<iframe
			bind:this={frame}
			class="playtest_frame"
			title="Playtest"
			src="/playtest/playtest.html"
			allow="autoplay"
			on:load={() => frame?.focus()}
		/>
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
	/* the stop and pause buttons stay on top of the player */
	.above {
		z-index: 90;
	}
	/* next to the stop button */
	.pause_btn {
		margin-left: calc(var(--corner-size) + var(--corner-gap));
	}
</style>
