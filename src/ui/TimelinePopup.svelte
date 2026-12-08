<!-- Timeline popup: every Start Pos, End trigger and trigger of the part of the level that is loaded, ordered from left to
     right, with the time the player needs to get there at normal speed. Click a row to jump the camera to it. -->
<script lang="ts">
	import { createEventDispatcher, onMount } from "svelte"
	import GDPanel from "./GDPanel.svelte"
	import GDText from "./GDText.svelte"
	import GDButton from "./GDButton.svelte"
	import { pixiApp, storePosState } from "../editor/app"
	import { describeEvent, TIMELINE_IDS } from "../editor/triggerInfo"

	const dispatch = createEventDispatcher<{ close: void }>()
	const NORMAL_SPEED = 311.58 // world units per second at 1x, like the playtest

	type Row = { id: number; x: number; y: number; group: number; title: string; text: string }
	let rows: Row[] = []

	const collect = () => {
		const out: Row[] = []
		const ed = pixiApp?.editorNode
		for (const chunk of (ed?.world.children ?? []) as any[]) {
			if (!chunk.loaded) continue
			for (const node of (chunk.children ?? []) as any[]) {
				const o = node.obj
				if (!o || !TIMELINE_IDS.has(o.id)) continue
				const [title, text] = describeEvent(o)
				out.push({ id: o.id, x: o.x, y: o.y, group: o.group || 0, title, text })
			}
		}
		rows = out.sort((a, b) => a.x - b.x)
	}
	onMount(collect)

	const jump = (r: Row) => {
		const ed = pixiApp?.editorNode
		if (!ed) return
		ed.cameraPos.x = r.x
		ed.cameraPos.y = r.y
		storePosState(pixiApp)
		dispatch("close")
	}
</script>

<svelte:window
	on:keydown={(e) => {
		if (e.key === "Escape") dispatch("close")
	}}
/>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<div class="overlay" on:click|self={() => dispatch("close")}>
	<GDPanel variant="blue" fit={false} width="min(640px, 100%)">
		<div class="panel">
			<div class="title"><GDText font="gold" text="Timeline" size={38} /></div>

			<div class="list">
				{#each rows as r}
					<button class="item" on:click={() => jump(r)}>
						<img class="icon" draggable="false" alt="" src={`/gd/objects/main/${r.id}.png`} />
						<span class="what">
							<b>{r.title}</b>
							<span>{r.text}{r.group ? ` (in group ${r.group})` : ""}</span>
						</span>
						<span class="when">{(r.x / 30).toFixed(0)} blocks<br />{(r.x / NORMAL_SPEED).toFixed(1)}s</span>
					</button>
				{:else}
					<div class="empty">No Start Pos or triggers in the loaded part of the level.</div>
				{/each}
			</div>

			<div class="buttons">
				<GDButton color="purple" label="Refresh" textSize={22} on:click={collect} />
				<GDButton color="green" label="OK" on:click={() => dispatch("close")} />
			</div>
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
		width: 100%;
		box-sizing: border-box;
	}
	.list {
		width: 100%;
		max-height: min(380px, 55vh);
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.item {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		padding: 4px 8px;
		border: 2px solid #000;
		border-radius: 6px;
		background: rgba(0, 0, 0, 0.35);
		color: #fff;
		text-align: left;
		cursor: pointer;
		font-family: Helvetica, sans-serif;
		font-size: 14px;
	}
	.item:hover {
		background: rgba(125, 255, 0, 0.25);
	}
	.icon {
		width: 34px;
		height: 34px;
		object-fit: contain;
		flex: none;
	}
	.what {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-width: 0;
	}
	.when {
		flex: none;
		text-align: right;
		font-size: 12px;
		opacity: 0.85;
	}
	.empty {
		text-align: center;
		padding: 18px;
		opacity: 0.8;
	}
	.buttons {
		display: flex;
		gap: 8px;
	}
</style>
