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
		// keep the official level name and song file, so the engine loads and plays that level's music
		window.currentlevel = [lv[0], lv[1], "online_gdplace", ["Online", (lv[3] && lv[3][1]) || "Unknown"], lv[4]];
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
							preBoot: function (g) { window.__gdGame = g; g.registry.set("autoStartGame", true); }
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

	// ---------- platformer controls ----------
	// The engine only knows the auto-runner. In the playtest the cube is a platformer: left / right move it
	// (A / D, arrow keys or the on-screen buttons) and it stands still when nothing is pressed. Jump is the
	// engine's normal jump (Space, Up, W or a click), plus the on-screen jump button.
	var held = { left: false, right: false };
	function applyMove() {
		try {
			if (typeof playerSpeed !== "undefined" && typeof SpeedPortal !== "undefined") {
				playerSpeed = SpeedPortal.ONE_TIMES * ((held.right ? 1 : 0) - (held.left ? 1 : 0));
			}
		} catch (err) {}
		requestAnimationFrame(applyMove);
	}
	requestAnimationFrame(applyMove);
	var KEYS = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right" };
	window.addEventListener("keydown", function (e) { if (KEYS[e.code]) held[KEYS[e.code]] = true; }, true);
	window.addEventListener("keyup", function (e) { if (KEYS[e.code]) held[KEYS[e.code]] = false; }, true);
	window.addEventListener("blur", function () { held.left = held.right = false; });

	function fakeKey(type, code, keyCode) {
		var ev = new KeyboardEvent(type, { code: code, key: code === "Space" ? " " : code, bubbles: true, cancelable: true });
		Object.defineProperty(ev, "keyCode", { get: function () { return keyCode; } });
		Object.defineProperty(ev, "which", { get: function () { return keyCode; } });
		window.dispatchEvent(ev);
	}
	function makeButton(img, css, flip, down, up) {
		var b = document.createElement("div");
		b.style.cssText = "position:fixed;bottom:18px;width:84px;height:75px;background:url(" + img + ") center/contain no-repeat;" +
			"opacity:.55;touch-action:none;user-select:none;-webkit-user-select:none;z-index:10;" + css + (flip ? "transform:scaleX(-1);" : "");
		b.addEventListener("pointerdown", function (e) { e.preventDefault(); b.style.opacity = "1"; b.setPointerCapture(e.pointerId); down(); });
		var release = function () { b.style.opacity = ".55"; up(); };
		b.addEventListener("pointerup", release);
		b.addEventListener("pointercancel", release);
		document.body.appendChild(b);
	}
	function addTouchButtons() {
		makeButton("/ui/pbtn_move.png", "left:18px;", true, function () { held.left = true; }, function () { held.left = false; });
		makeButton("/ui/pbtn_move.png", "left:118px;", false, function () { held.right = true; }, function () { held.right = false; });
		makeButton("/ui/pbtn_jump.png", "right:18px;", false, function () { fakeKey("keydown", "Space", 32); }, function () { fakeKey("keyup", "Space", 32); });
	}
	addTouchButtons();

	// ---------- music on / off ----------
	// GJ_playMusicBtn_001 toggles all sound of the playtest (the engine's music runs through Phaser's sound manager).
	var musicOn = true;
	try { musicOn = localStorage.getItem("gdplace_playtest_music") !== "0"; } catch (err) {}
	var musicBtn = null;
	function applyMusic() {
		try {
			var sm = window.__gdGame && window.__gdGame.sound;
			if (sm) {
				sm.mute = !musicOn;
				if (typeof sm.setVolume === "function") sm.setVolume(musicOn ? 1 : 0);
				sm.sounds.forEach(function (s) { if (s.key === "menu_music" && s.isPlaying) s.stop(); }); // no menu loop under the level
			}
		} catch (err) {}
		if (musicBtn) musicBtn.style.filter = musicOn ? "" : "grayscale(1) brightness(.6)";
		if (musicBtn) musicBtn.style.opacity = musicOn ? "1" : ".7";
		if (musicBtn) musicBtn.setAttribute("aria-pressed", musicOn ? "true" : "false");
	}
	(function addMusicButton() {
		musicBtn = document.createElement("button");
		musicBtn.setAttribute("aria-label", "Playtest music");
		musicBtn.title = "Music on / off";
		musicBtn.style.cssText = "position:fixed;top:10px;right:10px;width:64px;height:66px;padding:0;border:0;background:url(/ui/playtest_music.png) center/contain no-repeat;cursor:pointer;z-index:10;touch-action:manipulation;";
		musicBtn.addEventListener("click", function (e) {
			e.preventDefault();
			musicOn = !musicOn;
			try { localStorage.setItem("gdplace_playtest_music", musicOn ? "1" : "0"); } catch (err) {}
			applyMusic();
			musicBtn.blur();
		});
		document.body.appendChild(musicBtn);
		applyMusic();
		var musicStarted = false;
		setInterval(function () {
			applyMusic(); // the engine can start new sounds (restart, level change)
			// the engine does not start the song of an online level by itself, so start it once; after a death
			// the engine restarts it on its own
			try {
				var sc = !musicStarted && window.__gdGame && window.__gdGame.scene.getScene("GameScene");
				if (sc && sc._audio && sc._state && sc._level) {
					musicStarted = true;
					sc._audio.startMusic(0);
				}
			} catch (err) {}
		}, 1000);
	})();

	// ---------- pause / resume (the pause button of the parent page) ----------
	window.addEventListener("message", function (e) {
		var d = e.data;
		if (!d || d.type !== "gdplace-playtest-pause" || !window.__gdGame) return;
		try {
			if (d.paused) {
				window.__gdGame.scene.pause("GameScene");
				window.__gdGame.sound.pauseAll();
				held.left = held.right = false;
			} else {
				window.__gdGame.scene.resume("GameScene");
				window.__gdGame.sound.resumeAll();
			}
		} catch (err) {}
	});
	parent.postMessage({ type: "gdplace-playtest-ready" }, "*");
	window.addEventListener("keydown", function (e) {
		if (e.key === "Escape" && !e.defaultPrevented) parent.postMessage({ type: "gdplace-playtest-exit" }, "*");
	});
})();
