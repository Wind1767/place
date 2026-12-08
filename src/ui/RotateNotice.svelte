<script lang="ts">
	// Phones / tablets: the editor only works in one orientation. Change this one line to flip it.
	const REQUIRED: "landscape" | "portrait" = "landscape"
	const WRONG = REQUIRED == "landscape" ? "portrait" : "landscape"
</script>

<div class="rotate_notice" data-wrong={WRONG} role="alert">
	<svg class="phone" class:to_portrait={REQUIRED == "portrait"} viewBox="0 0 64 64" aria-hidden="true">
		<rect x="20" y="6" width="24" height="46" rx="5" fill="none" stroke="#fff" stroke-width="4" />
		<circle cx="32" cy="45" r="2.5" fill="#fff" />
	</svg>
	<div class="msg">Please rotate your device to {REQUIRED} mode</div>
</div>

<style>
	.rotate_notice {
		display: none;
		position: fixed;
		inset: 0;
		z-index: 100000;
		background: #0c1f5c;
		color: #fff;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 24px;
		text-align: center;
		padding: 24px;
		font-family: Pusab, Helvetica, sans-serif;
		-webkit-text-stroke: 1px black;
		paint-order: stroke fill;
	}
	.msg {
		font-size: 24px;
		line-height: 1.3;
	}
	.phone {
		width: 96px;
		height: 96px;
		animation: rotate_hint 2.4s ease-in-out infinite;
	}
	@keyframes rotate_hint {
		0%, 15% { transform: rotate(0deg); }
		55%, 100% { transform: rotate(-90deg); }
	}
	.phone.to_portrait {
		animation-name: rotate_hint_back;
	}
	@keyframes rotate_hint_back {
		0%, 15% { transform: rotate(-90deg); }
		55%, 100% { transform: rotate(0deg); }
	}
	@media (pointer: coarse) and (orientation: portrait) {
		.rotate_notice[data-wrong="portrait"] { display: flex; }
	}
	@media (pointer: coarse) and (orientation: landscape) {
		.rotate_notice[data-wrong="landscape"] { display: flex; }
	}
</style>
