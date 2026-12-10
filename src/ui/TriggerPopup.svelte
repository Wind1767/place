<!-- Trigger popup: every trigger has its own options (target group, value, ...), stored in startMode / startSpeed.
     The encodings are the same ones the playtest and the Timeline use (see triggerInfo.ts). -->
<script lang="ts">
	import { createEventDispatcher } from "svelte"
	import GDPanel from "./GDPanel.svelte"
	import GDText from "./GDText.svelte"
	import GDButton from "./GDButton.svelte"

	export let id = 0
	export let mode = 0
	export let speed = 0

	const dispatch = createEventDispatcher<{ change: { mode: number; speed: number }; close: void }>()

	const NAMES: Record<number, string> = { 899: "Colour trigger", 901: "Move trigger", 1049: "Toggle trigger", 1007: "Alpha trigger", 1006: "Pulse trigger", 1268: "Spawn trigger" }
	const DIRS = ["Up", "Down", "Left", "Right"]
	const DISTS = [30, 60, 150, 300, 600]
	const TIMES = [0.25, 0.5, 1, 2, 4]
	const FADES = [0, 0.5, 1, 2, 4]
	const COLOURS = ["White", "Red", "Orange", "Yellow", "Green", "Cyan", "Blue", "Purple", "Magenta", "Black"]
	const PULSE_TIMES = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8]
	const DELAYS = [0, 0.25, 0.5, 1, 2, 3, 4, 6, 8, 10]
	const COLOUR_FADES = [0, 0.5, 1, 2, 3, 5, 8, 10, 15, 20]

	const known = id in NAMES
	const clamp = (v: number, hi: number) => Math.max(0, Math.min(hi, Math.floor(v) || 0))
	const set = (m: number, s: number) => {
		mode = m
		speed = s
		dispatch("change", { mode, speed })
	}
	const setGroup = (g: number) => set(clamp(g, 999), speed)

	// the packed option in startSpeed, one helper per trigger
	$: dir = speed % 4
	$: dist = Math.floor(speed / 4) % 5
	$: time = Math.floor(speed / 20) % 5
	$: alpha = speed % 11
	$: fade = Math.floor(speed / 11) % 5
	$: colour = speed % 10
	$: pulseTime = Math.floor(speed / 10) % 10

	$: hasGroup = id !== 899
	$: title = NAMES[id] ?? `Trigger ${id}`
</script>

<svelte:window
	on:keydown={(e) => {
		if (e.key === "Escape") dispatch("close")
	}}
/>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<div class="overlay" on:click|self={() => dispatch("close")}>
	<GDPanel variant="blue" fit={true} width="min(680px, 100%)">
		<div class="panel">
			<div class="title"><GDText font="gold" text={title} size={36} /></div>

			{#if hasGroup}
				<div class="label"><GDText font="gold" text={id === 1268 ? "Target group (spawned)" : "Target group"} size={22} /></div>
				<div class="row">
					<GDButton color="purple" label="-" textSize={26} on:click={() => setGroup(mode - 1)} />
					<input class="num" type="number" min="0" max="999" value={mode} on:input={(e) => setGroup(+e.currentTarget.value)} />
					<GDButton color="purple" label="+" textSize={26} on:click={() => setGroup(mode + 1)} />
				</div>
			{/if}

			{#if id === 901}
				<div class="label"><GDText font="gold" text="Direction" size={22} /></div>
				<div class="row">
					{#each DIRS as n, i}<GDButton color={dir === i ? "green" : "purple"} label={n} textSize={20} on:click={() => set(mode, i + 4 * dist + 20 * time)} />{/each}
				</div>
				<div class="label"><GDText font="gold" text="Distance (units)" size={22} /></div>
				<div class="row">
					{#each DISTS as n, i}<GDButton color={dist === i ? "green" : "purple"} label={`${n}`} textSize={20} on:click={() => set(mode, dir + 4 * i + 20 * time)} />{/each}
				</div>
				<div class="label"><GDText font="gold" text="Time (s)" size={22} /></div>
				<div class="row">
					{#each TIMES as n, i}<GDButton color={time === i ? "green" : "purple"} label={`${n}`} textSize={20} on:click={() => set(mode, dir + 4 * dist + 20 * i)} />{/each}
				</div>
			{:else if id === 1049}
				<div class="label"><GDText font="gold" text="State" size={22} /></div>
				<div class="row">
					<GDButton color={speed ? "green" : "purple"} label="On" textSize={22} on:click={() => set(mode, 1)} />
					<GDButton color={!speed ? "green" : "purple"} label="Off" textSize={22} on:click={() => set(mode, 0)} />
				</div>
			{:else if id === 1007}
				<div class="label"><GDText font="gold" text="Opacity" size={22} /></div>
				<div class="row">
					{#each Array(11) as _, i}<GDButton color={alpha === i ? "green" : "purple"} label={`${i * 10}%`} textSize={18} on:click={() => set(mode, i + 11 * fade)} />{/each}
				</div>
				<div class="label"><GDText font="gold" text="Fade time (s)" size={22} /></div>
				<div class="row">
					{#each FADES as n, i}<GDButton color={fade === i ? "green" : "purple"} label={`${n}`} textSize={20} on:click={() => set(mode, alpha + 11 * i)} />{/each}
				</div>
			{:else if id === 1006}
				<div class="label"><GDText font="gold" text="Colour" size={22} /></div>
				<div class="row">
					{#each COLOURS as n, i}<GDButton color={colour === i ? "green" : "purple"} label={n} textSize={18} on:click={() => set(mode, i + 10 * pulseTime)} />{/each}
				</div>
				<div class="label"><GDText font="gold" text="Fade out (s)" size={22} /></div>
				<div class="row">
					{#each PULSE_TIMES as n, i}<GDButton color={pulseTime === i ? "green" : "purple"} label={`${n}`} textSize={18} on:click={() => set(mode, colour + 10 * i)} />{/each}
				</div>
			{:else if id === 1268}
				<div class="label"><GDText font="gold" text="Delay (s)" size={22} /></div>
				<div class="row">
					{#each DELAYS as n, i}<GDButton color={speed === i ? "green" : "purple"} label={`${n}`} textSize={18} on:click={() => set(mode, i)} />{/each}
				</div>
			{:else if id === 899}
				<div class="label"><GDText font="gold" text="Changes" size={22} /></div>
				<div class="row">
					<GDButton color={mode === 0 ? "green" : "purple"} label="Background" textSize={20} on:click={() => set(0, speed)} />
					<GDButton color={mode === 1 ? "green" : "purple"} label="Ground" textSize={20} on:click={() => set(1, speed)} />
				</div>
				<div class="label"><GDText font="gold" text="Fade time (s) - the colour is set in the Colors tab" size={20} /></div>
				<div class="row">
					{#each COLOUR_FADES as n, i}<GDButton color={speed === i ? "green" : "purple"} label={`${n}`} textSize={18} on:click={() => set(mode, i)} />{/each}
				</div>
			{:else}
				<div class="label"><GDText font="gold" text="Value" size={22} /></div>
				<div class="row">
					<GDButton color="purple" label="-" textSize={26} on:click={() => set(mode, clamp(speed - 1, 99))} />
					<input class="num" type="number" min="0" max="99" value={speed} on:input={(e) => set(mode, clamp(+e.currentTarget.value, 99))} />
					<GDButton color="purple" label="+" textSize={26} on:click={() => set(mode, clamp(speed + 1, 99))} />
				</div>
			{/if}
			{#if !known}
				<div class="note"><GDText font="gold" text="Saved with the level; the playtest does not run this trigger yet" size={18} /></div>
			{/if}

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
		gap: 8px;
		padding: 6px 4px;
		max-height: 80dvh;
		overflow-y: auto;
		scrollbar-width: none;
	}
	.panel::-webkit-scrollbar { display: none; }
	.row {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 6px;
	}
	.num {
		width: 110px;
		height: 44px;
		box-sizing: border-box;
		text-align: center;
		font-family: Pusab, Helvetica, sans-serif;
		font-size: 24px;
		color: white;
		background: #5b3220;
		border: 2px solid #3a1f12;
		border-radius: 6px;
		outline: none;
	}
	.done { margin-top: 8px; }
</style>
