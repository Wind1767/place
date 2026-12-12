// Playtest: a small platformer that runs right inside the editor (no iframe, no other engine). It reads the objects
// the editor has loaded, uses src/hitboxes.json for collisions, and moves a cube with the keyboard / touch buttons.
import * as PIXI from "pixi.js"
import HITBOXES from "../hitboxes.json"
import { pixiApp, DEFAULT_BG_COLOR } from "./app"
import { vec } from "../utils/vector"
import { settings, getMusicVolume } from "../settings/settings"
import { levelSettings } from "../backend/state"
import { get } from "svelte/store"
import RIGS from "../playerRigs.json"
import BOOM from "../explosion.json"

// GDWeb default player colours (primary / secondary)
const P1 = 0x7dff00
const P2 = 0x00ffff

// Physics ported from Web Dashers (core/player.js + utils/config.js). Its velocities are "pixels per frame" in a world
// whose blocks are 60 px and whose vertical scale factor d is 0.9; ours has 30-unit blocks and runs in seconds, so
// V converts a Web Dashers velocity and ACC a Web Dashers acceleration (per frame squared) to units per second.
const V = 0.9 * 60 * 0.5 // 27
const ACC = 0.9 * 60 * 60 * 0.5 // 1620
const P = 1.916398 // Web Dashers' base gravity (the "p" constant)
const SPEED = 311.58 // units per second (GD normal speed)
const GRAVITY = P * ACC
const FALL_MAX = 30 * V // terminal velocity of the cube, ball, robot and spider
const HALF = 15 // the cube is 30 x 30
const HURT = 4.5 // inner box used against hazards (WD: 18 of 60-unit blocks -> 9 here)
const VIEW_HEIGHT = 360 // world units visible from top to bottom
// gravity and jump start speed depend on the speed portal (_gdSpeedConsts in player.js); `speed` is in units per second
const speedConsts = (speed: number) => {
	if (speed < 280) return { grav: 1.880398, yStart: 21.240064 }
	if (speed < 350) return { grav: P, yStart: 22.360064 }
	if (speed < 430) return { grav: 1.914398, yStart: 22.840064 }
	return { grav: 1.922398, yStart: 22.460064 }
}
const PAD_IDS = new Set([35, 140, 1332]) // yellow, pink, red pads (blue pad 67 below)
const ORB_IDS = new Set([36, 141, 1333]) // yellow, pink, red orbs (blue 84, green 1022, black 1330 below)
const FLIP_PADS = new Set([67]) // blue pad: flips gravity and launches
const DASH_ORBS = new Set([1704, 1751]) // green / pink dash: a quick burst forward
const SPEEDS: Record<number, number> = { 200: 251.16, 201: 311.58, 202: 387.42, 203: 468, 1334: 576 } // speed portals
const SIZE_PORTALS: Record<number, boolean> = { 99: false, 101: true } // normal / mini
const MIRROR_PORTALS = new Set([45, 46]) // only change the look of the level in the real game: nothing to do here

const CEIL = Infinity // no invisible ceiling: you can fly as high as you like
// gamemode portals (wave 660 and swing 1933 are not playable here: the portal stays, but it does nothing)
const PORTALS: Record<number, Mode> = { 12: "cube", 13: "ship", 47: "ball", 111: "ufo", 745: "robot", 1331: "spider", 660: "wave", 1933: "swing" }
const GRAVITY_PORTALS: Record<number, number> = { 10: 1, 11: -1 }
// group triggers: move (901), toggle (1049), alpha (1007), pulse (1006) and spawn (1268)
type GEvent = { own: number; x: number; kind: "move" | "toggle" | "alpha" | "pulse" | "spawn"; group: number; dx: number; dy: number; dur: number; on: boolean; a?: number; hex?: number }
const PULSE_COLOURS = [0xffffff, 0xff0000, 0xff8000, 0xffff00, 0x00ff00, 0x00ffff, 0x0066ff, 0x8000ff, 0xff00ff, 0x000000]
const PULSE_TIMES = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8] // seconds the pulse takes to fade back out
const SPAWN_DELAYS = [0, 0.25, 0.5, 1, 2, 3, 4, 6, 8, 10] // seconds before the spawned group's triggers run
const mixTint = (from: number, to: number, k: number) => {
	const c = (sh: number) => Math.round(((from >> sh) & 255) * (1 - k) + ((to >> sh) & 255) * k)
	return (c(16) << 16) | (c(8) << 8) | c(0)
}
export type Mode = "cube" | "ship" | "ball" | "ufo" | "robot" | "spider" | "wave" | "swing"

type Box = { cx: number; cy: number; w: number; h: number; rot: number; r: number; id: number; kind: string }

export type PlaytestState = "idle" | "running" | "paused"

export class Playtest {
	state: PlaytestState = "idle"
	// input (set by the page)
	left = false
	right = false
	jump = false

	private get half() {
		// boomlings.dev red box (normal / mini): wave 10 / 6, spider 27.5 / 16.5, everything else 30 / 18
		if (this.mode === "wave") return this.mini ? 3 : 5
		if (this.mode === "spider") return this.mini ? 8.25 : 13.75
		return this.mini ? 9 : HALF
	}
	private get hurt() {
		// boomlings.dev blue box (normal / mini): wave 3 / 3, others 9 / 10
		if (this.mode === "wave") return 1.5
		return this.mini ? 5 : HURT
	}
	private x = 0
	private y = HALF
	private vx = 0
	private vy = 0
	private onGround = false
	private wasGround = false
	private startX = 0
	private gdAccel = false // a pad / orb launch is faster than the normal ship / ufo limit: do not clamp it until it slows down
	private robotAcc = 0
	private robotJump = false
	private startModeIdx = 0
	private startSpeedIdx = 0
	private exits: { x: number; y: number }[] = [] // teleport exits (749)
	private startY = 0 // 0 = on the ground
	private ends: number[] = []
	// colour triggers (899): the main colour is the target colour; startMode 0 = background, 1 = ground; startSpeed = fade time
	private triggers: { x: number; hex: number; target: number; dur: number }[] = []
	private trigI = 0
	// group triggers: move (901) and toggle (1049) act on every object that has the target group id
	private gEvents: GEvent[] = []
	// pulse trigger (1006): the group is tinted with a colour that fades back out; spawn trigger (1268): fires the triggers that belong to its target group
	private gPulse = new Map<number, { hex: number; t: number; dur: number }>()
	private gSpawns: { group: number; t: number; dur: number }[] = []
	private spawnPool = new Map<number, GEvent[]>()
	private gDirty = false
	private gEvI = 0
	private gOff = new Map<number, { x: number; y: number }>()
	private gHidden = new Set<number>()
	private gAlpha = new Map<number, number>()
	private gFades: { group: number; from: number; to: number; t: number; dur: number }[] = []
	private gMoves: { group: number; fx: number; fy: number; tx: number; ty: number; t: number; dur: number }[] = []
	private fades: { target: number; from: number; to: number; t: number; dur: number }[] = []
	private cols = [DEFAULT_BG_COLOR, 0x0066ff]
	private endX = Infinity // x of the nearest End trigger (object 3600) ahead of the start
	private dead = 0 // seconds left until respawn
	private spin = 0
	private used = new Set<number>() // pads/orbs touched this jump
	private jumpEdge = false
	private mode: Mode = "cube"
	private gdir = 1 // 1 = gravity pulls down, -1 = up
	private mini = false
	private hb: PIXI.Graphics | null = null
	private hbKey = ""
	// the two player hitboxes, always the size the simulation really uses: outer (solid blocks, red) and inner (hazards, blue)
	private hbSpin: PIXI.Graphics | null = null
	private drawHitbox() {
		if (!this.hb || !this.cube) return
		// keep the axis-aligned boxes upright while the icon spins (the spinning one follows the icon)
		const c = this.cube
		this.hb.rotation = -c.rotation * Math.sign(c.scale.x * c.scale.y || 1)
		const key = `${this.half}|${this.hurt}|${this.mini}|${this.mode}`
		if (key === this.hbKey) return
		this.hbKey = key
		const k = 1 / (this.mini ? 0.6 : 1) // the cube container is scaled for mini: undo it
		const h = this.half * k, u = this.hurt * k
		this.hb.clear()
		this.hb.lineStyle(1.5, 0xff0000, 1).beginFill(0xff0000, 0.1).drawRect(-h, -h, h * 2, h * 2).endFill()
		this.hb.lineStyle(1.5, 0x0000ff, 1).beginFill(0x0000ff, 0.25).drawRect(-u, -u, u * 2, u * 2).endFill()
		if (!this.hbSpin) {
			this.hbSpin = new PIXI.Graphics()
			this.hbSpin.zIndex = 1000
			c.addChild(this.hbSpin)
		}
		this.hbSpin.clear()
		if (this.mode !== "wave") {
			// WD also shows the dark-red circle and the box that turns with the icon
			this.hbSpin.lineStyle(1.5, 0xb30001, 1).drawCircle(0, 0, h).drawRect(-h, -h, h * 2, h * 2)
		}
	}
	private rig: { kind: "robot" | "spider"; holders: PIXI.Container[]; time: number; anim: string } | null = null
	private fx: PIXI.Container | null = null
	private bits: { s: PIXI.Sprite; vx: number; vy: number; life: number; max: number; spin: number; grow: number; g: number; s0: number; endScale: number }[] = []
	private booms: { s: PIXI.Sprite; t: number }[] = []
	private trailAcc = 0
	private audio: HTMLAudioElement | null = null
	private editorMusic = false
	private dash = 0 // seconds of dash left
	private speed = SPEED
	private facing = 1
	private cube: PIXI.Container | null = null
	private saved: { zoom: number; cam: PIXI.Point | { x: number; y: number } } | null = null
	private tick = (d: number) => this.step(Math.min(d / 60, 1 / 20))
	private onEnd: () => void

	constructor(onEnd: () => void) {
		this.onEnd = onEnd
	}

	start() {
		const ed = pixiApp?.editorNode
		if (!ed || this.state !== "idle") return
		this.saved = { zoom: ed.zoomLevel, cam: { x: ed.cameraPos.x, y: ed.cameraPos.y } }
		const size = vec(window.innerWidth, window.innerHeight)
		this.startX = Math.max(30, ed.toWorld(vec(0, 0), size).x + 60)
		this.startY = 0
		// without a Start Pos the level's own default (Level settings popup) decides
		this.startModeIdx = get(levelSettings).startMode
		this.startSpeedIdx = get(levelSettings).startSpeed
		this.endX = Infinity
		this.ends = []
		this.triggers = []
		this.gEvents = []
		this.exits = []
		// Start Pos (31): with "Start at Start Pos" on, begin at the one nearest to the middle of the screen (anywhere in the level),
		// otherwise at the left edge of the screen. End trigger (3600): reaching it finishes the run
		const mid = ed.toWorld(vec(size.x / 2, size.y / 2), size)
		const useStart = settings.startAtStartPos?.enabled !== false
		let bestStart: any = null
		for (const chunk of ed.world.children as any[]) {
			if (!chunk.loaded) continue
			for (const node of chunk.children as any[]) {
				const o = node.obj
				if (!o) continue
				if (o.id === 31) {
					if (!bestStart || Math.hypot(o.x - mid.x, o.y - mid.y) < Math.hypot(bestStart.x - mid.x, bestStart.y - mid.y)) bestStart = o
				} else if (o.id === 3600) this.ends.push(o.x)
				else if (o.id === 749) this.exits.push({ x: o.x, y: o.y })
				else if (o.id === 1006) this.gEvents.push({ own: o.group || 0, x: o.x, kind: "pulse", group: o.startMode || 0, dx: 0, dy: 0, dur: PULSE_TIMES[Math.floor((o.startSpeed || 0) / 10) % 10], on: true, hex: PULSE_COLOURS[(o.startSpeed || 0) % 10] })
				else if (o.id === 1268) this.gEvents.push({ own: o.group || 0, x: o.x, kind: "spawn", group: o.startMode || 0, dx: 0, dy: 0, dur: SPAWN_DELAYS[(o.startSpeed || 0) % 10], on: true })
				else if (o.id === 1007) this.gEvents.push({ own: o.group || 0, x: o.x, kind: "alpha", group: o.startMode || 0, dx: 0, dy: 0, dur: [0, 0.5, 1, 2, 4][Math.floor((o.startSpeed || 0) / 11) % 5], on: true, a: ((o.startSpeed || 0) % 11) / 10 })
				else if (o.id === 1049) this.gEvents.push({ own: o.group || 0, x: o.x, kind: "toggle", group: o.startMode || 0, dx: 0, dy: 0, dur: 0, on: !!o.startSpeed })
				else if (o.id === 901) {
					const p = o.startSpeed || 0
					const d = [30, 60, 150, 300, 600][Math.floor(p / 4) % 5]
					const dir = p % 4 // up, down, left, right (the editor world is y-up)
					this.gEvents.push({ own: o.group || 0, x: o.x, kind: "move", group: o.startMode || 0, dx: dir === 2 ? -d : dir === 3 ? d : 0, dy: dir === 0 ? d : dir === 1 ? -d : 0, dur: [0.25, 0.5, 1, 2, 4][Math.floor(p / 20) % 5], on: true })
				} else if (o.id === 899) this.triggers.push({ x: o.x, hex: parseInt(o.mainColor?.hex ?? "ffffff", 16) || 0, target: o.startMode ? 1 : 0, dur: [0, 0.5, 1, 2, 3, 5, 8, 10, 15, 20][o.startSpeed || 0] })
			}
		}
		if (useStart && bestStart) {
			this.startX = bestStart.x
			this.startY = bestStart.y
			this.startModeIdx = bestStart.startMode || 0
			this.startSpeedIdx = bestStart.startSpeed || 0
		}
		// the nearest End trigger ahead of the start
		this.triggers.sort((a, b) => a.x - b.x)
		// a trigger that belongs to a group some spawn trigger targets is spawn-triggered: it no longer fires by position
		const spawnTargets = new Set(this.gEvents.filter((e) => e.kind === "spawn").map((e) => e.group))
		this.spawnPool = new Map()
		this.gEvents = this.gEvents.filter((e) => {
			if (e.own <= 0 || !spawnTargets.has(e.own)) return true
			const list = this.spawnPool.get(e.own) ?? []
			list.push(e)
			this.spawnPool.set(e.own, list)
			return false
		})
		this.gEvents.sort((a, b) => a.x - b.x)
		this.endX = Math.min(Infinity, ...this.ends.filter((x) => x > this.startX))
		if (this.endX <= this.startX) this.endX = Infinity
		const cube = new PIXI.Container()
		cube.sortableChildren = false
		cube.parentGroup = ed.layerGroup
		cube.zOrder = 400
		ed.addChild(cube)
		this.cube = cube
		const fx = new PIXI.Container()
		fx.parentGroup = ed.layerGroup
		fx.zOrder = 350
		ed.addChild(fx)
		this.fx = fx
		const zoom = window.innerHeight / VIEW_HEIGHT
		ed.zoomLevel = 8 * Math.log2(zoom)
		document.body.classList.add("playtesting")
		ed.tooltip.visible = false
		// performance: nothing is clicked while playing, so skip hit-testing every sprite
		ed.world.interactiveChildren = false
		ed.selectableWorld.interactiveChildren = false
		this.respawn()
		this.state = "running"
		this.startMusic()
		pixiApp.app.ticker.add(this.tick)
	}

	pause(on: boolean) {
		if (this.state === "idle") return
		this.state = on ? "paused" : "running"
		if (on) {
			this.left = this.right = this.jump = false
			this.audio?.pause()
		} else this.audio?.play().catch(() => {})
	}

	stop() {
		if (this.state === "idle") return
		pixiApp.app.ticker.remove(this.tick)
		const ed0 = pixiApp.editorNode
		document.body.classList.remove("playtesting")
		this.state = "idle"
		pixiApp.bgColorOverride = pixiApp.groundColorOverride = null
		this.restoreGroups()
		this.left = this.right = this.jump = false
		ed0.world.interactiveChildren = true
		ed0.selectableWorld.interactiveChildren = true
		this.cube?.destroy()
		this.cube = null
		this.fx?.destroy({ children: true })
		this.fx = null
		this.bits = []
		this.booms = []
		this.rig = null
		if (this.audio) {
			this.audio.pause()
			this.audio = null
		}
		if (this.editorMusic) pixiApp.playMusic()
		const ed = pixiApp.editorNode
		if (this.saved) {
			ed.zoomLevel = this.saved.zoom
			ed.cameraPos = vec(this.saved.cam.x, this.saved.cam.y)
		}
		this.saved = null
		this.onEnd()
	}

	pressJump() {
		if (!this.jump) this.jumpEdge = true
		this.jump = true
	}

	private respawn() {
		if (this.audio) this.audio.currentTime = 0
		this.x = this.startX
		this.y = this.startY > 0 ? this.startY : this.half
		this.vx = this.vy = 0
		this.onGround = true
		this.spin = 0
		this.used.clear()
		this.gdir = 1
		this.robotJump = false
		this.gdAccel = false
		this.mini = false
		this.dash = 0
		this.facing = 1
		// colour triggers: back to the default colours, then apply every trigger that lies before the start point at once
		this.cols = [DEFAULT_BG_COLOR, 0x0066ff]
		this.fades = []
		this.trigI = 0
		while (this.trigI < this.triggers.length && this.triggers[this.trigI].x <= this.startX) this.cols[this.triggers[this.trigI].target] = this.triggers[this.trigI++].hex
		this.applyCols()
		this.resetGroups()
		this.gEvI = 0
		while (this.gEvI < this.gEvents.length && this.gEvents[this.gEvI].x <= this.startX) this.fireGroup(this.gEvents[this.gEvI++], true)
		this.applyGroups()
		this.speed = [SPEED, 251.16, 387.42, 468, 576][this.startSpeedIdx] ?? SPEED
		this.setMode((['cube', 'ship', 'ball', 'ufo', 'robot', 'spider'] as Mode[])[this.startModeIdx] ?? 'cube')
		// climb out of anything solid the spawn point lies in
		for (let i = 0; i < 80 && this.solids(this.x, this.y).length; i++) this.y += 30
		this.focus(true)
	}

	// ---------- look of each gamemode (real Geometry Dash icons, tinted with the default colours) ----------
	private setMode(mode: Mode) {
		this.mode = mode
		this.rig = null
		if (!this.cube) return
		this.cube.sortableChildren = false
		for (const c of this.cube.removeChildren()) c.destroy()
		const part = (name: string, tint: number, x = 0, y = 0, k = 0.5, alpha = 1) => {
			const s = PIXI.Sprite.from(`/gd/player/${name}.png`)
			s.anchor.set(0.5)
			s.scale.set(k, -k) // the editor world is drawn upside down: this keeps the icon upright
			s.position.set(x, y)
			s.tint = tint
			s.alpha = alpha
			this.cube!.addChild(s)
		}
		const G = 0x7dff00,
			C = 0x00ffff
		// robot / spider: all their parts (legs, head, torso) placed like in the game's idle pose
		const rig = (kind: "robot" | "spider") => {
			const holders: PIXI.Container[] = []
			this.cube!.sortableChildren = true
			for (const p of (RIGS as any)[kind].parts) {
				const holder = new PIXI.Container()
				for (const [name, off, tint] of [[p.t, p.o, G], [p.t2, p.o2, C]] as any) {
					if (!name) continue
					const s = PIXI.Sprite.from(`/gd/player/parts/${name}`)
					s.anchor.set(0.5)
					s.scale.set(0.5, -0.5)
					s.position.set(off[0] / 2, off[1] / 2)
					s.tint = tint
					holder.addChild(s)
				}
				holders.push(holder)
				this.cube!.addChild(holder)
			}
			this.rig = { kind, holders, time: 0, anim: "" }
			this.poseRig(0)
		}
		if (mode === "cube") (part("cube_1", G), part("cube_2", C))
		else if (mode === "ship") (part("cube_1", G, 2, 6, 0.25), part("cube_2", C, 2, 6, 0.25), part("jet_1", G, 0, -1, 0.2), part("jet_2", C, 0, -1, 0.2))
		else if (mode === "ball") (part("ball_1", G, 0, 0, 0.43), part("ball_2", C, 0, 0, 0.43)) // 71px art -> 30 units, like the hitbox
		else if (mode === "ufo") {
			// the little cube sits BEHIND the saucer (a bit lower), the glass dome goes over everything
			part("cube_1", G, 0, 10, 0.26)
			part("cube_2", C, 0, 10, 0.26)
			part("ufo_1", G)
			part("ufo_2", C)
			part("ufo_3", 0xffffff, 0, 14.5, 0.5, 0.6)
		} else if (mode === "wave") (part("dart_1", G, 0, 0, 0.5), part("dart_2", C, 0, 0, 0.5))
		else if (mode === "swing") (part("swing_1", G), part("swing_2", C), part("swing_3", 0xffffff, 0, 0, 0.5, 0.8))
		else rig(mode === "robot" ? "robot" : "spider")
		this.hbKey = ""
		this.hb = null
		this.hbSpin = null
		if (settings.showHitboxes?.enabled) {
			this.hb = new PIXI.Graphics()
			this.hb.zIndex = 1000
			this.cube.addChild(this.hb)
			this.drawHitbox()
		}
	}

	// ---------- level data ----------
	private near(): Box[] {
		const out: Box[] = []
		const ed = pixiApp.editorNode
		for (const chunk of ed.world.children as any[]) {
			if (!chunk.loaded) continue
			for (const node of chunk.children as any[]) {
				const o = node.obj
				if (!o) continue
				const off = o.group ? this.gOff.get(o.group) : undefined
				if (o.group && this.gHidden.has(o.group)) continue // toggled off: no collision
				const ox = o.x + (off?.x ?? 0), oy = o.y + (off?.y ?? 0)
				if (Math.abs(ox - this.x) > 200 || Math.abs(oy - this.y) > 400) continue
				const h = (HITBOXES as any)[o.id] ?? (PORTALS[o.id] || GRAVITY_PORTALS[o.id] || SIZE_PORTALS[o.id] !== undefined || SPEEDS[o.id] || o.id === 747 || MIRROR_PORTALS.has(o.id) ? { k: "portal", w: 34, h: 86 } : null)
				if (!h) continue
				const s = o.scale || 1
				out.push({
					cx: ox, cy: oy, w: (h.w ?? 0) * s, h: (h.h ?? 0) * s, rot: -((o.rotation || 0) * Math.PI) / 180,
					r: (h.r ?? 0) * s, id: o.id, kind: h.k,
				})
			}
		}
		return out
	}

	// axis-aligned bounds of a (possibly rotated) rectangle
	private bounds(b: Box) {
		if (b.r) return { l: b.cx - b.r, rt: b.cx + b.r, bt: b.cy - b.r, tp: b.cy + b.r }
		const c = Math.abs(Math.cos(b.rot)), s = Math.abs(Math.sin(b.rot))
		const hw = (b.w * c + b.h * s) / 2, hh = (b.w * s + b.h * c) / 2
		return { l: b.cx - hw, rt: b.cx + hw, bt: b.cy - hh, tp: b.cy + hh }
	}

	private solids(x: number, y: number) {
		return this.near()
			.filter((b) => b.kind === "solid")
			.map((b) => this.bounds(b))
			.filter((a) => x + this.half > a.l + 0.01 && x - this.half < a.rt - 0.01 && y + this.half > a.bt + 0.01 && y - this.half < a.tp - 0.01)
	}

	// exact test of the player's small box against a hazard / special (rotated rectangle or circle)
	private touches(b: Box, half: number) {
		const dx = this.x - b.cx, dy = this.y - b.cy
		if (b.r) {
			const px = Math.max(-half, Math.min(half, -dx)), py = Math.max(-half, Math.min(half, -dy))
			return (dx + px) ** 2 + (dy + py) ** 2 < b.r * b.r
		}
		// player box in the rectangle's own frame, then a SAT check against the rectangle
		const c = Math.cos(-b.rot), s = Math.sin(-b.rot)
		const lx = dx * c - dy * s, ly = dx * s + dy * c
		const ex = half * (Math.abs(c) + Math.abs(s)), ey = half * (Math.abs(s) + Math.abs(c))
		if (Math.abs(lx) >= b.w / 2 + ex || Math.abs(ly) >= b.h / 2 + ey) return false
		// the player's own axes (diamond test for rotated hazards)
		const c2 = Math.cos(b.rot), s2 = Math.sin(b.rot)
		const hx = (b.w / 2) * Math.abs(c2) + (b.h / 2) * Math.abs(s2)
		const hy = (b.w / 2) * Math.abs(s2) + (b.h / 2) * Math.abs(c2)
		return Math.abs(dx) < hx + half && Math.abs(dy) < hy + half
	}

	// ---------- simulation ----------
	private step(dt: number) {
		if (this.state !== "running" || !this.cube) return
		this.updateFx(dt)
		if (this.dead > 0) {
			this.dead -= dt
			if (this.dead <= 0) this.respawn()
			return
		}
		const n = Math.ceil(dt / (1 / 240))
		for (let i = 0; i < n && this.dead <= 0; i++) this.sim(dt / n)
		if (this.dead <= 0 && this.x >= this.endX) return this.stop() // level complete
		this.jumpEdge = false
		this.trail(dt)
		this.poseRig(dt)
		this.draw(dt)
		this.focus(false)
	}

	private resetGroups() {
		this.gOff.clear()
		this.gHidden.clear()
		this.gAlpha.clear()
		this.gFades = []
		this.gMoves = []
		this.gPulse.clear()
		this.gSpawns = []
		this.gDirty = false
	}

	/** run every trigger that belongs to the group a spawn trigger points at */
	private fireSpawn(group: number, instant: boolean, depth: number) {
		if (depth > 8) return // a spawn trigger that (indirectly) spawns itself must not loop forever
		for (const ev of this.spawnPool.get(group) ?? []) this.fireGroup(ev, instant, depth + 1)
	}

	private fireGroup(e: GEvent, instant = false, depth = 0) {
		if (e.group <= 0) return
		if (e.kind === "spawn") {
			if (instant || e.dur <= 0) this.fireSpawn(e.group, instant, depth)
			else this.gSpawns.push({ group: e.group, t: 0, dur: e.dur })
			return
		}
		if (e.kind === "pulse") {
			if (!instant) this.gPulse.set(e.group, { hex: e.hex ?? 0xffffff, t: 0, dur: Math.max(0.05, e.dur) })
			return
		}
		if (e.kind === "alpha") {
			const from = this.gAlpha.get(e.group) ?? 1
			this.gFades = this.gFades.filter((f) => f.group !== e.group)
			if (instant || e.dur <= 0) this.gAlpha.set(e.group, e.a ?? 1)
			else this.gFades.push({ group: e.group, from, to: e.a ?? 1, t: 0, dur: e.dur })
			return
		}
		if (e.kind === "toggle") {
			if (e.on) this.gHidden.delete(e.group)
			else this.gHidden.add(e.group)
			return
		}
		const cur = this.gOff.get(e.group) ?? { x: 0, y: 0 }
		if (instant || e.dur <= 0) this.gOff.set(e.group, { x: cur.x + e.dx, y: cur.y + e.dy })
		else this.gMoves.push({ group: e.group, fx: cur.x, fy: cur.y, tx: cur.x + e.dx, ty: cur.y + e.dy, t: 0, dur: e.dur })
	}

	private updateGroups(dt: number) {
		while (this.gEvI < this.gEvents.length && this.gEvents[this.gEvI].x <= this.x) this.fireGroup(this.gEvents[this.gEvI++])
		for (let i = this.gFades.length - 1; i >= 0; i--) {
			const f = this.gFades[i]
			f.t += dt
			const k = Math.min(1, f.t / f.dur)
			this.gAlpha.set(f.group, f.from + (f.to - f.from) * k)
			if (k >= 1) this.gFades.splice(i, 1)
		}
		for (let i = this.gSpawns.length - 1; i >= 0; i--) {
			const sp = this.gSpawns[i]
			sp.t += dt
			if (sp.t >= sp.dur) {
				this.gSpawns.splice(i, 1)
				this.fireSpawn(sp.group, false, 0)
			}
		}
		for (const [g, pu] of this.gPulse) {
			pu.t += dt
			if (pu.t >= pu.dur) {
				this.gPulse.delete(g)
				this.gDirty = true // one more applyGroups to put the original colours back
			}
		}
		for (let i = this.gMoves.length - 1; i >= 0; i--) {
			const m = this.gMoves[i]
			m.t += dt
			const k = Math.min(1, m.t / m.dur)
			this.gOff.set(m.group, { x: m.fx + (m.tx - m.fx) * k, y: m.fy + (m.ty - m.fy) * k })
			if (k >= 1) this.gMoves.splice(i, 1)
		}
	}

	/** put every loaded object that belongs to a group where the triggers moved it (and hide it when toggled off) */
	private applyGroups() {
		const ed = pixiApp?.editorNode
		if (!ed) return
		this.gDirty = false
		for (const chunk of ed.world.children as any[]) {
			if (!chunk.loaded) continue
			for (const node of chunk.children as any[]) {
				const o = node.obj
				if (!o || !o.group) continue
				const pulse = this.gPulse.get(o.group)
				if (pulse) {
					if (node.__pm === undefined) {
						node.__pm = node.mainSprite().tint
						node.__pd = node.detailSprite().tint
					}
					const k = 1 - pulse.t / pulse.dur
					node.mainSprite().tint = mixTint(node.__pm, pulse.hex, k)
					node.detailSprite().tint = mixTint(node.__pd, pulse.hex, k)
				} else if (node.__pm !== undefined) {
					node.mainSprite().tint = node.__pm
					node.detailSprite().tint = node.__pd
					node.__pm = undefined
					node.__pd = undefined
				}
				const off = this.gOff.get(o.group)
				node.position.set(o.x + (off?.x ?? 0), o.y + (off?.y ?? 0))
				if (node.__pt === undefined) node.__pt = node.visible
				node.visible = node.__pt && !this.gHidden.has(o.group)
				if (node.__pa === undefined) node.__pa = node.alpha
				node.alpha = node.__pa * (this.gAlpha.get(o.group) ?? 1)
			}
		}
	}

	/** after the playtest: every grouped object back to where it was built */
	private restoreGroups() {
		const ed = pixiApp?.editorNode
		this.resetGroups()
		if (!ed) return
		for (const chunk of ed.world.children as any[]) {
			for (const node of chunk.children as any[]) {
				const o = node.obj
				if (!o || !o.group) continue
				node.position.set(o.x, o.y)
				if (node.__pt !== undefined) node.visible = node.__pt
				node.__pt = undefined
				if (node.__pa !== undefined) node.alpha = node.__pa
				node.__pa = undefined
				if (node.__pm !== undefined) {
					node.mainSprite().tint = node.__pm
					node.detailSprite().tint = node.__pd
					node.__pm = undefined
					node.__pd = undefined
				}
			}
		}
	}

	private applyCols() {
		pixiApp.bgColorOverride = this.cols[0]
		pixiApp.groundColorOverride = this.cols[1]
	}

	private mix(a: number, b: number, k: number) {
		const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k)
		return (ch(16) << 16) | (ch(8) << 8) | ch(0)
	}

	private updateTriggers(dt: number) {
		while (this.trigI < this.triggers.length && this.triggers[this.trigI].x <= this.x) {
			const t = this.triggers[this.trigI++]
			this.fades = this.fades.filter((f) => f.target !== t.target)
			if (t.dur <= 0) this.cols[t.target] = t.hex
			else this.fades.push({ target: t.target, from: this.cols[t.target], to: t.hex, t: 0, dur: t.dur })
		}
		for (let i = this.fades.length - 1; i >= 0; i--) {
			const f = this.fades[i]
			f.t += dt
			const k = Math.min(1, f.t / f.dur)
			this.cols[f.target] = this.mix(f.from, f.to, k)
			if (k >= 1) this.fades.splice(i, 1)
		}
		this.applyCols()
	}

	private sim(dt: number) {
		this.updateTriggers(dt)
		this.updateGroups(dt)
		if (this.gOff.size || this.gHidden.size || this.gAlpha.size || this.gPulse.size || this.gDirty) this.applyGroups()
		let dirIn = (this.right ? 1 : 0) - (this.left ? 1 : 0)
		// every gamemode moves only with A / D
		if (dirIn) this.facing = dirIn
		this.vx = dirIn * this.speed
		if (this.dash > 0) {
			// dash orb: a burst forward with no gravity
			this.dash -= dt
			this.vx = this.facing * this.speed * 1.9
		}
		const things = this.near()
		const s = this.gdir
		const mode = this.mode
		const edge = this.jumpEdge

		// ---- what a click / hold does and how gravity acts in each mode (ported from Web Dashers' player.js) ----
		const c = speedConsts(this.speed)
		const mf = this.mini ? 0.8 : 1 // mini jump factor
		let g = this.gdir
		if (this.dash > 0) {
			this.vy = 0
		} else if (mode === "cube") {
			if (this.jump && this.onGround) {
				this.vy = this.trunc(s * c.yStart * mf * V)
				this.onGround = false
				this.puff(5)
			}
			this.vy = this.trunc(this.vy - g * c.grav * ACC * dt)
			if (this.vy * g < -FALL_MAX) this.vy = -g * FALL_MAX
		} else if (mode === "ball") {
			if (edge && this.onGround) {
				// the jump speed points the old way "up", then gravity flips
				this.vy = this.trunc(s * c.yStart * mf * 0.6 * V)
				this.gdir = -s
				this.onGround = false
			}
			this.vy = this.trunc(this.vy - this.gdir * P * 0.6 * ACC * dt)
			if (this.vy * this.gdir < -FALL_MAX) this.vy = -this.gdir * FALL_MAX
		} else if (mode === "spider") {
			if (edge && this.onGround) this.spiderJump()
			this.vy = this.trunc(this.vy - this.gdir * P * 0.6 * ACC * dt)
			if (this.vy * this.gdir < -FALL_MAX) this.vy = -this.gdir * FALL_MAX
		} else if (mode === "ship") {
			const k = this.mini ? 1.176470588 : 1
			const falling = g > 0 ? this.vy < P * V : this.vy > -P * V
			let m1 = this.jump ? -1 : 0.8 // holding thrusts, releasing drags down
			if (!this.jump && !falling && !this.gdAccel) m1 = 1.2
			const m2 = this.jump && falling ? 0.5 : 0.4
			this.vy -= P * ACC * dt * g * m1 * m2 * k
			if (!this.gdAccel) {
				const lo = g > 0 ? -12.8 * V * k : -16 * V * k
				const hi = g > 0 ? 16 * V * k : 12.8 * V * k
				this.vy = Math.max(lo, Math.min(hi, this.vy))
			} else if (this.vy * g < 16 * V * k && this.vy * g > -12.8 * V * k) this.gdAccel = false
		} else if (mode === "ufo") {
			const f = this.mini ? 0.85 : 1
			const up = this.vy * s
			if (this.gdAccel && ((up >= 0 && up < (16 / f) * V) || (up <= 0 && up > (-12.8 / f) * V))) this.gdAccel = false
			if (edge) {
				const jv = (this.mini ? 13.6 : 14) * V
				if (this.vy * s < jv) this.vy = this.trunc(jv * s)
				this.onGround = false
			}
			const mult = this.vy * s >= 2 * c.grav * V ? 1.2 : 0.8
			this.vy = this.trunc(this.vy - s * mult * P * 0.5 * ACC * dt / f)
			if (!this.gdAccel) {
				const upNow = Math.max((-12.8 / f) * V, Math.min((16 / f) * V, this.vy * s))
				this.vy = this.trunc(upNow * s)
			}
		} else if (mode === "wave") {
			// ported from Web Dashers' _updateWaveJump: hold = 45 degrees up, release = 45 degrees down (mini wave is steeper)
			this.vy = (this.jump ? 1 : -1) * g * this.speed * (this.mini ? 2 : 1)
			if ((this.onGround && this.vy * g <= 0) || (this.y + this.half >= CEIL - 0.5 && this.vy * g > 0 && g > 0)) this.vy = 0
		} else if (mode === "swing") {
			// tap flips gravity; the pull is a bit stronger than the ship's (Web Dashers' _updateSwingJump)
			if (edge) {
				this.gdir = -this.gdir
				g = this.gdir
				this.onGround = false
			}
			this.vy -= P * (this.mini ? 0.6 : 0.4) * ACC * dt * g
			if (!this.gdAccel) this.vy = Math.max(-16 * V, Math.min(16 * V, this.vy))
		} else if (mode === "robot") {
			const grav = 0.9 * c.grav * ACC
			if (edge && this.onGround) {
				this.vy = this.trunc(s * c.yStart * 0.5 * mf * V)
				this.robotAcc = 0
				this.robotJump = true
				this.onGround = false
			} else if (this.robotJump) {
				// holding the button keeps the jump speed for a moment (gravity is cancelled)
				if (this.jump && this.robotAcc < 1.5) this.robotAcc += dt * 60 * 0.1
				else this.vy = this.trunc(this.vy - s * grav * dt)
				if (this.vy * s < 2 * c.grav * V) this.robotJump = false
			} else {
				this.vy = this.trunc(this.vy - s * grav * dt)
				if (this.vy * s < -FALL_MAX) this.vy = -s * FALL_MAX
			}
		}

		g = this.gdir // a ball jump, pad or orb may have flipped gravity just now

		// ---- vertical move and landing (works for both gravity directions) ----
		const prevY = this.y
		this.y += this.vy * dt
		this.onGround = false
		const ceilOn = mode !== "cube" || g < 0
		if (this.y - this.half <= 0) {
			this.y = this.half
			if (this.vy < 0) this.vy = 0
			if (g > 0) this.onGround = true
		}
		if (ceilOn && this.y + this.half >= CEIL) {
			this.y = CEIL - this.half
			if (this.vy > 0) this.vy = 0
			if (g < 0) this.onGround = true
		}
		for (const a of this.solids(this.x, this.y)) {
			if (this.vy <= 0 && prevY - this.half >= a.tp - 4) {
				this.y = a.tp + this.half
				this.vy = 0
				if (g > 0) this.onGround = true
			} else if (this.vy >= 0 && prevY + this.half <= a.bt + 4) {
				this.y = a.bt - this.half
				this.vy = 0
				if (g < 0) this.onGround = true
			}
		}

		// ---- horizontal: blocks stop the cube ----
		this.x = Math.max(this.half, this.x + this.vx * dt)
		for (const a of this.solids(this.x, this.y)) {
			if (this.vx > 0) this.x = a.l - this.half
			else if (this.vx < 0) this.x = a.rt + this.half
		}

		// ---- hazards, portals, pads and rings ----
		for (const b of things) {
			if (b.kind === "hazard" && !settings.noclip?.enabled && this.touches(b, this.hurt)) return this.die()
			const key = Math.round(b.cx * 7 + b.cy * 13)
			if (b.kind === "portal") {
				if (!this.touches(b, this.half)) continue
				if (b.id === 747) {
					// teleport portal: jump (vertically) to the nearest exit portal ahead of it
					let exit: { x: number; y: number } | null = null
					for (const e of this.exits) if (e.x > b.cx && (!exit || e.x < exit.x)) exit = e
					if (exit) {
						this.y = exit.y
						this.onGround = false
					}
				} else if (PORTALS[b.id] && PORTALS[b.id] !== this.mode) this.enterMode(PORTALS[b.id])
				else if (GRAVITY_PORTALS[b.id] !== undefined) this.gdir = GRAVITY_PORTALS[b.id]
				else if (SIZE_PORTALS[b.id] !== undefined) this.mini = SIZE_PORTALS[b.id]
				else if (SPEEDS[b.id]) this.speed = SPEEDS[b.id]
				// mirror portals (45 / 46), wave (660) and swing: nothing to do in this platformer
			} else if (b.kind === "special") {
				const hit = this.touches(b, this.half)
				if (!hit) {
					this.used.delete(key)
					continue
				}
				if (this.used.has(key) || this.mode === "wave") continue // the wave ignores pads and rings
				const ship = this.mode === "ship"
				const ufo = this.mode === "ufo"
				const ball = this.mode === "ball"
				const spider = this.mode === "spider"
				const robot = this.mode === "robot"
				const mf = this.mini ? 0.8 : 1
				const yS = speedConsts(this.speed).yStart
				if (PAD_IDS.has(b.id) || FLIP_PADS.has(b.id)) {
					this.used.add(key)
					let bump = 1
					if (b.id === 140) bump = ship ? 0.35 : ufo ? 0.4 : ball || spider ? 0.7 : 0.65
					else if (b.id === 1332) bump = ship ? (this.mini ? 0.95 : 0.63) : ufo ? (this.mini ? 0.98 : 0.6) : 1.25
					else if (b.id === 67) bump = 0.8
					const vel = 16 * 2 * bump * mf * (ball || spider ? 0.6 : 1) * V
					this.vy = this.trunc(this.gdir * vel) // pushed the old way "up"; a blue pad then flips gravity
					this.gdAccel = b.id === 1332
					if (b.id === 67) this.gdir = -this.gdir
					this.robotJump = false
					this.onGround = false
				} else if (edge && (ORB_IDS.has(b.id) || b.id === 84 || b.id === 1022 || b.id === 1330)) {
					this.used.add(key)
					let base = robot ? 0.9 : 1
					if (b.id === 141) base = ship ? 0.37 : ufo ? 0.42 : ball ? 0.77 : 0.72
					else if (b.id === 1333) {
						base = ship ? (this.mini ? 1.4 : 1) : ufo ? (this.mini ? 1.36 : 1.02) : ball ? 1.34 : robot ? 1.28 : spider ? 1.34 : 1.38
						this.gdAccel = true
					} else if (b.id === 84) base = 0.8
					else if (b.id === 1022) base = ship ? 0.7 : 1
					let vel = yS * base * mf
					if (ball || spider) vel *= 0.7
					if (b.id === 1330) {
						// black orb: slams you toward the ground
						vel = ship ? -28 : ufo ? -22.4 : spider ? -33 : -30
						this.gdAccel = true
					}
					if (b.id === 1022) this.gdir = -this.gdir // green: flip first, then launch
					this.vy = this.trunc(this.gdir * vel * V)
					if (b.id === 84) this.gdir = -this.gdir // blue: launch, then flip
					this.robotJump = false
					this.onGround = false
				} else if (edge && DASH_ORBS.has(b.id)) {
					this.used.add(key)
					this.dash = 0.28
				}
			}
		}
	}

	// Web Dashers' _gdTrunc: velocities are rounded to 3 decimals of a half step, like the real game does
	private trunc(v: number) {
		const h = v / V / 2
		const i = Math.trunc(h)
		return 2 * (i + Math.trunc((h - i) * 1000) / 1000) * V
	}

	private enterMode(m: Mode) {
		this.setMode(m)
		this.robotJump = false
		this.gdAccel = false
		if (m === "ship") this.vy *= 0.4
	}

	// spider: jumps straight to the surface on the other side and flips gravity
	private spiderJump() {
		const dir = this.gdir // up when gravity pulls down
		let y = this.y
		for (let d = 4; d <= 400; d += 4) {
			const ny = this.y + dir * d
			if (ny - this.half < 0 || ny + this.half > CEIL || this.solids(this.x, ny).length) break
			y = ny
		}
		this.y = y
		this.gdir = -this.gdir
		this.vy = 0
		this.onGround = true
	}

	private die() {
		this.explode()
		this.dead = 0.6
		if (this.cube) this.cube.visible = false
	}

	// ---------- robot / spider animation (frames come from the Web Dashers AnimDesc files) ----------
	private poseRig(dt: number) {
		const r = this.rig
		if (!r) return
		const air = !this.onGround
		let anim = "idle"
		if (air) anim = this.vy * this.gdir > 0 ? "jump" : "fall"
		else if (Math.abs(this.vx) > 1) anim = "run"
		if (anim !== r.anim) {
			r.anim = anim
			r.time = 0
		}
		const frames = (RIGS as any)[r.kind].anims[anim] as number[][][]
		if (!frames?.length) return
		r.time += dt
		const fps = anim === "run" ? 36 : 24
		const i = Math.floor(r.time * fps) % frames.length
		frames[i].forEach((f, k) => {
			const h = r.holders[k]
			if (!h || !f) return
			h.position.set(f[0], f[1])
			h.scale.set(f[2] * (f[5] ? -1 : 1), f[3])
			h.rotation = (-f[4] * Math.PI) / 180
			h.zIndex = f[6]
		})
	}

	// ---------- particles (Web Dashers style: hard-edged square sprites, additive blend, shrink + fade; GDWeb player colours) ----------
	private static dot: PIXI.Texture | null = null
	private static getDot() {
		if (Playtest.dot) return Playtest.dot
		const c = document.createElement("canvas")
		c.width = c.height = 64
		const g = c.getContext("2d")!
		// Geometry Dash particles are hard-edged SQUARES (not soft round dots)
		g.fillStyle = "#fff"
		g.fillRect(0, 0, 64, 64)
		return (Playtest.dot = PIXI.Texture.from(c))
	}

	private bit(x: number, y: number, vx: number, vy: number, size: number, life: number, tint: number, spin = 0, grow = 0, gravity = 0, endScale = 0) {
		if (!this.fx) return
		const s = new PIXI.Sprite(Playtest.getDot())
		s.anchor.set(0.5)
		s.width = s.height = size
		s.tint = tint
		s.blendMode = PIXI.BLEND_MODES.ADD
		s.position.set(x, y)
		this.fx.addChild(s)
		this.bits.push({ s, vx, vy, life, max: life, spin, grow, g: gravity, s0: s.scale.x, endScale })
	}

	private updateFx(dt: number) {
		for (let i = this.bits.length - 1; i >= 0; i--) {
			const b = this.bits[i]
			b.life -= dt
			if (b.life <= 0) {
				b.s.destroy()
				this.bits.splice(i, 1)
				continue
			}
			const t = 1 - b.life / b.max // 0 -> 1
			b.vy += b.g * dt
			b.s.x += b.vx * dt
			b.s.y += b.vy * dt
			b.s.rotation += b.spin * dt
			b.s.alpha = 1 - t
			b.s.scale.set(b.s0 * (1 + (b.endScale - 1) * t))
		}
		for (let i = this.booms.length - 1; i >= 0; i--) {
			const e = this.booms[i]
			e.t += dt
			const n = Math.floor(e.t * 30)
			if (n >= BOOM.length) {
				e.s.destroy()
				this.booms.splice(i, 1)
				continue
			}
			e.s.texture = PIXI.Texture.from(`/gd/fx/${(BOOM as any)[n].f}`)
		}
	}

	// Particle numbers are Web Dashers' own (player.js _initParticles), halved because a Web Dashers block is 60 units and
	// ours is 30: 16px "square" sprite at scale 0.5 -> 4 units, speeds 110-190 -> 55-95, gravity 600 -> 300, a spawn every 1/30 s.
	private static readonly WD_K = 0.5
	private trail(dt: number) {
		if (this.dead > 0) return
		if (this.onGround && !this.wasGround) this.puff(4) // landing
		this.wasGround = this.onGround
		this.trailAcc += dt
		const K = Playtest.WD_K
		while (this.trailAcc > 1 / 30) {
			this.trailAcc -= 1 / 30
			const k = this.mini ? 0.6 : 1
			const back = -this.facing
			const life = 0.15 + Math.random() * 0.3
			if (this.mode === "ship" || this.mode === "ufo") {
				// flying exhaust: 22-38 speed, orange -> red, same 8px square
				const a = ((225 + Math.random() * 90) * Math.PI) / 180
				const v = (22 + Math.random() * 16) * K
				this.bit(this.x + back * 12 * k, this.y - 5 * this.gdir * k, Math.cos(a) * v, -Math.sin(a) * v * this.gdir, 8 * K, life, Math.random() < 0.5 ? 0xff8000 : 0xff3000, 0, 0, -300 * this.gdir, 0)
			} else if (this.onGround && this.mode !== "ball") {
				// feet dust: up and a little sideways, falling back under gravity
				const a = ((225 + Math.random() * 90) * Math.PI) / 180
				const v = (110 + Math.random() * 80) * K
				this.bit(this.x + back * 10 * k, this.y - this.gdir * (this.half - 2), Math.cos(a) * v, -Math.sin(a) * v * this.gdir, 8 * K, life, P1, 0, 0, -600 * K * this.gdir, 0)
			}
		}
	}

	/** landing burst: 250-350 speed, 210-330 degrees, 10px squares, gravity 1000 (scaled like the rest) */
	private puff(n: number) {
		const K = Playtest.WD_K
		for (let i = 0; i < n * 3; i++) {
			const a = ((210 + Math.random() * 120) * Math.PI) / 180
			const v = (250 + Math.random() * 100) * K
			this.bit(this.x, this.y - this.gdir * (this.half - 2), Math.cos(a) * v, -Math.sin(a) * v * this.gdir, 10 * K, 0.05 + Math.random() * 0.55, P1, 0, 0, -1000 * K * this.gdir, 0)
		}
	}

	private explode() {
		if (!this.fx) return
		const s = new PIXI.Sprite(PIXI.Texture.from(`/gd/fx/${(BOOM as any)[0].f}`))
		s.anchor.set(0.5)
		s.scale.set(0.3, -0.3)
		s.tint = P1
		s.blendMode = PIXI.BLEND_MODES.ADD
		s.position.set(this.x, this.y)
		this.fx.addChild(s)
		this.booms.push({ s, t: 0 })
		// radial burst of round particles, like the GD death explosion: fast, slowed by drag, shrinking away
		for (let i = 0; i < 26; i++) {
			const a = (i / 26) * Math.PI * 2 + Math.random() * 0.4
			const v = 80 + Math.random() * 170
			this.bit(this.x, this.y, Math.cos(a) * v, Math.sin(a) * v, 7 + Math.random() * 7, 0.5 + Math.random() * 0.4, i % 3 ? P1 : P2, 0, 0, 0, 0.05)
		}
		for (let i = 0; i < 10; i++) {
			const a = Math.random() * Math.PI * 2
			const v = 30 + Math.random() * 60
			this.bit(this.x, this.y, Math.cos(a) * v, Math.sin(a) * v, 14 + Math.random() * 10, 0.35, 0xffffff, 0, 0, 0, 0.2)
		}
	}

	private startMusic() {
		this.editorMusic = !!pixiApp.playingMusic
		if (this.editorMusic) pixiApp.stopMusic()
		try {
			const a = new Audio("/gd/music/StereoMadness.mp3")
			a.loop = true
			a.volume = Math.max(0, Math.min(1, Number(getMusicVolume()) || 0.5))
			this.audio = a
			a.play().catch(() => {})
		} catch {}
	}

	private draw(dt: number) {
		if (!this.cube) return
		this.cube.visible = true
		this.cube.position.set(this.x, this.y)
		const m = this.mode
		const k = this.mini ? 0.6 : 1
		this.cube.scale.x = k * this.facing // face the way we are moving (also when going backwards)
		this.cube.scale.y = (m === "ball" ? 1 : this.gdir) * k // mirror vertically when gravity is flipped
		this.drawHitbox()
		if (m === "ship") this.cube.rotation = Math.atan2(this.vy, 300) * 0.8 * this.facing
		else if (m === "wave") this.cube.rotation = Math.atan2(this.vy, this.speed) * this.facing
		else if (m === "cube") {
			if (this.onGround) this.spin = Math.round(this.spin / (Math.PI / 2)) * (Math.PI / 2)
			else this.spin -= dt * 7 * this.gdir * this.facing
			this.cube.rotation = this.spin
		} else if (m === "ball") {
			this.spin -= (this.vx / 15) * dt
			this.cube.rotation = this.spin
		} else this.cube.rotation = 0
	}

	private focus(snap: boolean) {
		const ed = pixiApp.editorNode
		const half = VIEW_HEIGHT / 2
		const ty = Math.max(half - 60, this.y - 10)
		const tx = this.x + 90
		const k = snap ? 1 : 0.12
		ed.cameraPos = vec(ed.cameraPos.x + (tx - ed.cameraPos.x) * k, ed.cameraPos.y + (ty - ed.cameraPos.y) * k)
		if (snap) this.draw(0)
	}
}
