(function () {
	var SCRIPTS = [
		"assets/scripts/game/allObjects.js", "assets/scripts/game/allLevels.js",
		"assets/scripts/libs/phaser.min.js", "assets/scripts/libs/pako.min.js",
		"assets/scripts/utils/cache-manager.js", "assets/scripts/api/GDapiWrapper.js",
		"assets/scripts/utils/config.js", "assets/scripts/core/animations.js", "assets/scripts/core/triggers.js",
		"assets/scripts/core/level.js", "assets/scripts/core/player.js", "assets/scripts/core/audio.js",
		"assets/scripts/core/loading-screen.js", "assets/scripts/core/level-editor.js",
		"assets/scripts/core/ui-scene.js", "assets/scripts/core/game-scene.js", "assets/scripts/core/main.js"
	];
	var started = false;
	// the game scripts reset window.currentlevel, so set it again once everything is loaded (the Phaser game
	// only reads it later, when its assets have finished loading)
	function setLevel() {
		var lv = (window.allLevels && window.allLevels[window._gdPlaceSong]) || window.allLevels[0];
		window.currentlevel = [lv[0], "GD Place", "online_gdplace", ["Online", (lv[3] && lv[3][1]) || "Unknown"]];
	}
	function load(i) {
		if (i >= SCRIPTS.length) return;
		var s = document.createElement("script");
		s.src = SCRIPTS[i];
		s.onload = function () {
			// right after Phaser itself: make the game start the level at once, skipping the menu
			if (SCRIPTS[i].indexOf("phaser") >= 0) {
				var Orig = Phaser.Game;
				Phaser.Game = class extends Orig {
					constructor(cfg) {
						cfg.callbacks = Object.assign({}, cfg.callbacks, {
							preBoot: function (g) { g.registry.set("autoStartGame", true); }
						});
						super(cfg);
					}
				};
			}
			if (i === SCRIPTS.length - 1) setLevel();
			else load(i + 1);
		};
		document.body.appendChild(s);
	}
	window.addEventListener("message", function (e) {
		var d = e.data;
		if (started || !d || d.type !== "gdplace-playtest" || typeof d.level !== "string") return;
		started = true;
		window._onlineLevelId = "online_gdplace";
		window._onlineLevelString = d.level;
		window._onlineLevelName = "GD Place";
		window._onlineSongOffset = 0;
		window._onlineSongBuffer = null;
		window._onlineSongKey = null;
		window._gdPlaceSong = d.song || 0;
		load(0);
	});
	parent.postMessage({ type: "gdplace-playtest-ready" }, "*");
	window.addEventListener("keydown", function (e) {
		if (e.key === "Escape" && !e.defaultPrevented) parent.postMessage({ type: "gdplace-playtest-exit" }, "*");
	});
})();
