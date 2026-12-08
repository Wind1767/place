<!-- Level settings popup (admins): the level's name, the gamemode and speed the playtest starts with when there is no
     Start Pos, and the size of the build area. Every change is saved to the server straight away. -->
<script lang="ts">
	import { createEventDispatcher } from "svelte"
	import GDPanel from "./GDPanel.svelte"
	import GDText from "./GDText.svelte"
	import GDButton from "./GDButton.svelte"
	import { api } from "../backend/init"
	import { levelSettings, levelSize, refreshState } from "../backend/state"
	import { toast } from "./notify"
	import { toastErrorTheme, toastSuccessTheme } from "../const"

	const dispatch = createEventDispatcher<{ close: void }>()
	const MODES = ["Cube", "Ship", "Ball", "UFO", "Robot", "Spider"]
	const SPEEDS = ["1x", "0.5x", "2x", "3x", "4x"]

	let name = $levelSettings.name
	let width = String($levelSize?.width ?? "")
	let height = String($levelSize?.height ?? "")

	const save = async (key: string, value: string | number) => {
		try {
			await api("admin", { action: "set", key, value: String(value) })
			await refreshState()
			toast.push("Saved", toastSuccessTheme)
		} catch (err: any) {
			toast.push(`Failed! (${err?.message ?? "error"})`, toastErrorTheme)
		}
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
			<div class="title"><GDText font="gold" text="Level Settings" size={38} /></div>

			<div class="label"><GDText font="gold" text="Name" size={24} /></div>
			<input
				class="field"
				type="text"
				maxlength="30"
				bind:value={name}
				on:change={() => save("levelName", name.trim())}
			/>

			<div class="label"><GDText font="gold" text="Start gamemode (no Start Pos)" size={24} /></div>
			<div class="row">
				{#each MODES as m, i}
					<GDButton color={$levelSettings.startMode === i ? "green" : "purple"} label={m} textSize={22} on:click={() => save("levelStartMode", i)} />
				{/each}
			</div>

			<div class="label"><GDText font="gold" text="Start speed" size={24} /></div>
			<div class="row">
				{#each SPEEDS as sp, i}
					<GDButton color={$levelSettings.startSpeed === i ? "green" : "purple"} label={sp} textSize={22} on:click={() => save("levelStartSpeed", i)} />
				{/each}
			</div>

			<div class="label"><GDText font="gold" text="Size (cells)" size={24} /></div>
			<div class="row">
				<input class="field small" type="number" min="10" max="20000" bind:value={width} on:change={() => save("levelWidth", width)} />
				<GDText font="gold" text="x" size={24} />
				<input class="field small" type="number" min="10" max="2000" bind:value={height} on:change={() => save("levelHeight", height)} />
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
		align-items: center;
		justify-content: center;
		gap: 6px;
	}
	.field {
		width: min(320px, 90%);
		padding: 4px 8px;
		border-radius: 6px;
		border: 2px solid #000;
		font-family: Pusab, Helvetica, sans-serif;
		font-size: 16px;
		text-align: center;
	}
	.field.small {
		width: 110px;
	}
	.done {
		margin-top: 8px;
	}
</style>
