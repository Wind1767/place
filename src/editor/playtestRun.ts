// Playtest: a small platformer that runs right inside the editor (no iframe, no other engine). It reads the objects
// the editor has loaded, uses src/hitboxes.json for collisions, and moves a cube with the keyboard / touch buttons.
import * as PIXI from "pixi.js"
import HITBOXES from "../hitboxes.json"
import { pixiApp } from "./app"
import { vec } from "../utils/vector"
import { settings } from "../settings/settings"
import PARTS from "../playerParts.json"

const SPEED = 311.58 // units per second (GD normal speed)
const GRAVITY = 2794
const JUMP = 603
const FALL_MAX = 810
const HALF = 15 // the cube is 30 x 30
const HURT = 12 // smaller box used against hazards
const VIEW_HEIGHT = 360 // world units visible from top to bottom
const PADS: Record<number, number> = { 35: 864, 140: 570, 1332: 1080 }
const ORBS: Record<number, number> = { 36: 603, 141: 440, 1333: 860 }

const CEIL = 330 // ceiling (units) for every mode except a cube with normal gravity
// gamemode portals (wave 660 and swing 1933 are not playable here: the portal stays, but it does nothing)
const PORTALS: Record<number, Mode> = { 12: "cube", 13: "ship", 47: "ball", 111: "ufo", 745: "robot", 1331: "spider" }
const GRAVITY_PORTALS: Record<number, number> = { 10: 1, 11: -1 }
export type Mode = "cube" | "ship" | "ball" | "ufo" | "robot" | "spider"

type Box = { cx: number; cy: number; w: number; h: number; rot: number; r: number; id: number; kind: string }

export type PlaytestState = "idle" | "running" | "paused"

export class Playtest {
	state: PlaytestState = "idle"
	// input (set by the page)
	left = false
	right = false
	jump = false

	private x = 0
	private y = HALF
	private vx = 0
	private vy = 0
	private onGround = false
	private startX = 0
	private dead = 0 // seconds left until respawn
	private spin = 0
	private used = new Set<number>() // pads/orbs touched this jump
	private jumpEdge = false
	private mode: Mode = "cube"
	private gdir = 1 // 1 = gravity pulls down, -1 = up
	private boost = 0 // robot: how long the jump can still be held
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
		const cube = new PIXI.Container()
		cube.sortableChildren = false
		cube.parentGroup = ed.layerGroup
		cube.zOrder = 400
		ed.addChild(cube)
		this.cube = cube
		const zoom = window.innerHeight / VIEW_HEIGHT
		ed.zoomLevel = 8 * Math.log2(zoom)
		document.body.classList.add("playtesting")
		// performance: nothing is clicked while playing, so skip hit-testing every sprite
		ed.world.interactiveChildren = false
		ed.selectableWorld.interactiveChildren = false
		this.respawn()
		this.state = "running"
		pixiApp.app.ticker.add(this.tick)
	}

	pause(on: boolean) {
		if (this.state === "idle") return
		this.state = on ? "paused" : "running"
		if (on) this.left = this.right = this.jump = false
	}

	stop() {
		if (this.state === "idle") return
		pixiApp.app.ticker.remove(this.tick)
		const ed0 = pixiApp.editorNode
		document.body.classList.remove("playtesting")
		this.state = "idle"
		this.left = this.right = this.jump = false
		ed0.world.interactiveChildren = true
		ed0.selectableWorld.interactiveChildren = true
		this.cube?.destroy()
		this.cube = null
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
		this.x = this.startX
		this.y = HALF
		this.vx = this.vy = 0
		this.onGround = true
		this.spin = 0
		this.used.clear()
		this.gdir = 1
		this.boost = 0
		this.setMode("cube")
		// climb out of anything solid the spawn point lies in
		for (let i = 0; i < 80 && this.solids(this.x, this.y).length; i++) this.y += 30
		this.focus(true)
	}

	// ---------- look of each gamemode (real Geometry Dash icons, tinted with the default colours) ----------
	private setMode(mode: Mode) {
		this.mode = mode
		if (!this.cube) return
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
			for (const p of (PARTS as any)[kind]) {
				const holder = new PIXI.Container()
				holder.position.set(p.p[0], p.p[1])
				holder.rotation = (-p.r * Math.PI) / 180 // the file turns clockwise, the editor world is y-up
				holder.scale.set(p.s[0] * (p.f ? -1 : 1), p.s[1])
				for (const [name, off, tint] of [[p.t, p.o, G], [p.t2, p.o2, C]] as any) {
					if (!name) continue
					const s = PIXI.Sprite.from(`/gd/player/parts/${name}`)
					s.anchor.set(0.5)
					s.scale.set(0.5, -0.5)
					s.position.set(off[0] / 2, off[1] / 2)
					s.tint = tint
					holder.addChild(s)
				}
				this.cube!.addChild(holder)
			}
		}
		if (mode === "cube") (part("cube_1", G), part("cube_2", C))
		else if (mode === "ship") (part("cube_1", G, 3, 7, 0.27), part("cube_2", C, 3, 7, 0.27), part("ship_1", G, 0, -3))
		else if (mode === "ball") (part("ball_1", G), part("ball_2", C))
		else if (mode === "ufo") {
			// saucer first, then the little cube in front of it, then the glass dome (shifted up 14.5 units like the game does)
			part("ufo_1", G)
			part("ufo_2", C)
			part("cube_1", G, 0, 14, 0.26)
			part("cube_2", C, 0, 14, 0.26)
			part("ufo_3", 0xffffff, 0, 14.5, 0.5, 0.6)
		} else rig(mode === "robot" ? "robot" : "spider")
		if (settings.showHitboxes?.enabled) {
			const hb = new PIXI.Graphics()
			hb.lineStyle(1, 0xff0000, 1).drawRect(-HALF, -HALF, HALF * 2, HALF * 2)
			hb.lineStyle(1, 0x0000ff, 1).drawRect(-HURT, -HURT, HURT * 2, HURT * 2)
			this.cube.addChild(hb)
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
				if (!o || Math.abs(o.x - this.x) > 200 || Math.abs(o.y - this.y) > 400) continue
				const h = (HITBOXES as any)[o.id] ?? (PORTALS[o.id] || GRAVITY_PORTALS[o.id] ? { k: "portal", w: 34, h: 86 } : null)
				if (!h) continue
				const s = o.scale || 1
				out.push({
					cx: o.x, cy: o.y, w: (h.w ?? 0) * s, h: (h.h ?? 0) * s, rot: -((o.rotation || 0) * Math.PI) / 180,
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
			.filter((a) => x + HALF > a.l + 0.01 && x - HALF < a.rt - 0.01 && y + HALF > a.bt + 0.01 && y - HALF < a.tp - 0.01)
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
		if (this.dead > 0) {
			this.dead -= dt
			if (this.dead <= 0) this.respawn()
			return
		}
		const n = Math.ceil(dt / (1 / 240))
		for (let i = 0; i < n && this.dead <= 0; i++) this.sim(dt / n)
		this.jumpEdge = false
		this.draw(dt)
		this.focus(false)
	}

	private sim(dt: number) {
		this.vx = ((this.right ? 1 : 0) - (this.left ? 1 : 0)) * SPEED
		const things = this.near()
		const s = this.gdir
		const mode = this.mode
		const edge = this.jumpEdge

		// ---- what a click / hold does in each mode ----
		if (mode === "cube") {
			if (this.jump && this.onGround) {
				this.vy = s * JUMP
				this.onGround = false
			}
		} else if (mode === "ball") {
			if (edge && this.onGround) {
				this.gdir = -s // the ball flips gravity
				this.vy = this.gdir * -60
				this.onGround = false
			}
		} else if (mode === "ufo") {
			if (edge) this.vy = s * JUMP * 0.62
		} else if (mode === "robot") {
			if (this.jump && this.onGround) {
				this.vy = s * 330
				this.boost = 0.28
				this.onGround = false
			} else if (this.jump && this.boost > 0) {
				this.vy = s * Math.min(Math.abs(this.vy) + 2200 * dt, 570)
				this.boost -= dt
			} else this.boost = 0
		} else if (mode === "spider") {
			if (edge && this.onGround) this.spiderJump()
		}

		// ---- gravity / thrust ----
		const g = this.gdir
		if (mode === "ship") {
			this.vy += (this.jump ? g : -g) * (this.jump ? 1500 : 1100) * dt
			this.vy = Math.max(-380, Math.min(380, this.vy))
		} else {
			const k = mode === "ufo" ? 0.6 : mode === "ball" ? 0.9 : 1
			this.vy -= g * GRAVITY * k * dt
			const fall = mode === "ufo" ? 420 : FALL_MAX
			if (this.vy * g < -fall) this.vy = -g * fall
		}

		// ---- vertical move and landing (works for both gravity directions) ----
		const prevY = this.y
		this.y += this.vy * dt
		this.onGround = false
		const ceilOn = mode !== "cube" || g < 0
		if (this.y - HALF <= 0) {
			this.y = HALF
			if (this.vy < 0) this.vy = 0
			if (g > 0) this.onGround = true
		}
		if (ceilOn && this.y + HALF >= CEIL) {
			this.y = CEIL - HALF
			if (this.vy > 0) this.vy = 0
			if (g < 0) this.onGround = true
		}
		for (const a of this.solids(this.x, this.y)) {
			if (this.vy <= 0 && prevY - HALF >= a.tp - 4) {
				this.y = a.tp + HALF
				this.vy = 0
				if (g > 0) this.onGround = true
			} else if (this.vy >= 0 && prevY + HALF <= a.bt + 4) {
				this.y = a.bt - HALF
				this.vy = 0
				if (g < 0) this.onGround = true
			}
		}

		// ---- horizontal: blocks stop the cube ----
		this.x = Math.max(HALF, this.x + this.vx * dt)
		for (const a of this.solids(this.x, this.y)) {
			if (this.vx > 0) this.x = a.l - HALF
			else if (this.vx < 0) this.x = a.rt + HALF
		}

		// ---- hazards, portals, pads and rings ----
		for (const b of things) {
			if (b.kind === "hazard" && !settings.noclip?.enabled && this.touches(b, HURT)) return this.die()
			const key = Math.round(b.cx * 7 + b.cy * 13)
			if (b.kind === "portal") {
				if (!this.touches(b, HALF)) continue
				if (PORTALS[b.id] && PORTALS[b.id] !== this.mode) this.enterMode(PORTALS[b.id])
				else if (GRAVITY_PORTALS[b.id] !== undefined) this.gdir = GRAVITY_PORTALS[b.id]
			} else if (b.kind === "special") {
				const hit = this.touches(b, HALF)
				if (!hit) this.used.delete(key)
				else if (PADS[b.id] && !this.used.has(key)) {
					this.used.add(key)
					this.vy = this.gdir * PADS[b.id]
					this.onGround = false
				} else if (ORBS[b.id] && edge && !this.used.has(key)) {
					this.used.add(key)
					this.vy = this.gdir * ORBS[b.id]
					this.onGround = false
				}
			}
		}
	}

	private enterMode(m: Mode) {
		this.setMode(m)
		this.boost = 0
		if (m === "ship") this.vy *= 0.4
	}

	// spider: jumps straight to the surface on the other side and flips gravity
	private spiderJump() {
		const dir = this.gdir // up when gravity pulls down
		let y = this.y
		for (let d = 4; d <= 400; d += 4) {
			const ny = this.y + dir * d
			if (ny - HALF < 0 || ny + HALF > CEIL || this.solids(this.x, ny).length) break
			y = ny
		}
		this.y = y
		this.gdir = -this.gdir
		this.vy = 0
		this.onGround = true
	}

	private die() {
		this.dead = 0.6
		if (this.cube) this.cube.visible = false
	}

	private draw(dt: number) {
		if (!this.cube) return
		this.cube.visible = true
		this.cube.position.set(this.x, this.y)
		const m = this.mode
		this.cube.scale.y = m === "ball" ? 1 : this.gdir // mirror vertically when gravity is flipped
		if (m === "ship") this.cube.rotation = Math.atan2(this.vy, 300) * 0.8
		else if (m === "cube") {
			if (this.onGround) this.spin = Math.round(this.spin / (Math.PI / 2)) * (Math.PI / 2)
			else this.spin -= dt * 7 * this.gdir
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
