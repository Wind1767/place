<!-- The badge an admin gave a player, drawn next to their name. 0 = none. -->
<script lang="ts">
	export let badge = 0
	export let size = 1.2 // in em

	const FILES = ["", "mod", "elder", "leaderboard", "rate"]
	const NAMES = ["", "Moderator", "Elder Moderator", "Leaderboard Moderator", "Rate Advisor"]
</script>

{#if badge > 0 && FILES[badge]}
	<img class="badge" src={`/ui/badge/${FILES[badge]}.png`} alt={NAMES[badge]} title={NAMES[badge]} style="height:{size}em" draggable="false" />
{/if}

<style>
	.badge {
		display: inline-block;
		vertical-align: middle;
		margin: 0 0.2em;
		width: auto;
		pointer-events: auto;
	}
</style>
