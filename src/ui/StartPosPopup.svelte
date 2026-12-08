<!-- Start Position popup, like the Web Dashers one: pick the gamemode and the speed the player starts with.
     It edits the object that is about to be placed (startMode = gamemode, startSpeed = speed). -->
<script lang="ts">
	import { createEventDispatcher } from "svelte"
	import GDPanel from "./GDPanel.svelte"
	import GDText from "./GDText.svelte"
	import GDButton from "./GDButton.svelte"

	export let mode = 0
	export let speed = 0

	const MODES = ["Cube", "Ship", "Ball", "UFO", "Robot", "Spider"]
	// startSpeed index -> label (the same order as the speed portals in the playtest)
	const SPEEDS = ["1x", "0.5x", "2x", "3x", "4x"]

	const dispatch = createEventDispatcher<{ change: { mode: number; speed: number }; close: void }>()
	const pick = (m: number, s: number) => {
		mode = m
		speed = s
		dispatch("change", { mode, speed })
	}
</script>

<svelte:window
	on:keydown={(e) => {
		if (e.key === "Escape") dispatch("close")
	}}
/>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<div class="overlay" on:click|self={() => dispatch("close")}>
	<GDPanel variant="blue" fit={true} width="min(640px, 100%)">
		<div class="panel">
			<div class="title"><GDText font="gold" text="Start Pos" size={38} /></div>

			<div class="label"><GDText font="gold" text="Gamemode" size={24} /></div>
			<div class="row">
				{#each MODES as name, i}
					<GDButton color={mode === i ? "green" : "purple"} label={name} textSize={22} on:click={() => pick(i, speed)} />
				{/each}
			</div>

			<div class="label"><GDText font="gold" text="Speed" size={24} /></div>
			<div class="row">
				{#each SPEEDS as name, i}
					<GDButton color={speed === i ? "green" : "purple"} label={name} textSize={22} on:click={() => pick(mode, i)} />
				{/each}
			</div>

			<div class="done"><GDButton color="green" label="OK" on:click={() => dispatch("close")} /></div>
		</div>
	</GDPanel>
</div>

<style>
	@keyframes overlay_fade {
		from { background: rgba(0, 0, 0, 0); }
	}
	.overlay {
		animation: overlay_fade 0.2s ease-out;
		position: fixed;
		inset: 0;
		z-index: 60;
		display: flex;
		justify-content: center;
		align-items: center;
		padding: 12px;
		box-sizing: border-box;
		background: rgba(0, 0, 0, 0.35);
	}
	.panel {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
		padding: 6px 4px;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 6px;
	}
	.done {
		margin-top: 8px;
	}
</style>
