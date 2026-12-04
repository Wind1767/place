// Playtest: a small platformer that runs right inside the editor (no iframe, no other engine). It reads the objects
// the editor has loaded, uses src/hitboxes.json for collisions, and moves a cube with the keyboard / touch buttons.
import * as PIXI from "pixi.js"
import HITBOXES from "../hitboxes.json"
import { pixiApp } from "./app"
import { vec } from "../utils/vector"
import { settings } from "../settings/settings"

const SPEED = 311.58 // units per second (GD normal speed)
const GRAVITY = 2794
const JUMP = 603
const FALL_MAX = 810
const HALF = 15 // the cube is 30 x 30
const HURT = 12 // smaller box used against hazards
const VIEW_HEIGHT = 360 // world units visible from top to bottom
const PADS: Record<number, number> = { 35: 864, 140: 570, 1332: 1080 }
const ORBS: Record<number, number> = { 36: 603, 141: 440, 1333: 860 }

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
		// the real Geometry Dash cube icon (white body tinted green, inner square tinted cyan)
		const cube = new PIXI.Container()
		const body = PIXI.Sprite.from("/gd/player/cube_1.png")
		body.anchor.set(0.5)
		body.scale.set(0.5, -0.5) // the editor world is drawn upside down; this flips the icon upright
		body.tint = 0x7dff00
		const inner = PIXI.Sprite.from("/gd/player/cube_2.png")
		inner.anchor.set(0.5)
		inner.scale.set(0.5, -0.5)
		inner.tint = 0x00ffff
		cube.addChild(body, inner)
		if (settings.showHitboxes?.enabled) {
			// player hitboxes like in GD: outer box and the smaller one used against hazards
			const hb = new PIXI.Graphics()
			hb.lineStyle(1, 0xff0000, 1).drawRect(-HALF, -HALF, HALF * 2, HALF * 2)
			hb.lineStyle(1, 0x0000ff, 1).drawRect(-HURT, -HURT, HURT * 2, HURT * 2)
			cube.addChild(hb)
		}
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
		// climb out of anything solid the spawn point lies in
		for (let i = 0; i < 80 && this.solids(this.x, this.y).length; i++) this.y += 30
		this.focus(true)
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
				const h = (HITBOXES as any)[o.id]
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

		// jump: from the ground, or off a ring in reach
		const things = this.near()
		if (this.jump && this.onGround) {
			this.vy = JUMP
			this.onGround = false
		}
		// vertical
		const prevY = this.y
		this.vy = Math.max(this.vy - GRAVITY * dt, -FALL_MAX)
		this.y += this.vy * dt
		this.onGround = false
		if (this.y - HALF <= 0) {
			this.y = HALF
			this.vy = 0
			this.onGround = true
		}
		for (const a of this.solids(this.x, this.y)) {
			if (this.vy <= 0 && prevY - HALF >= a.tp - 4) {
				this.y = a.tp + HALF
				this.vy = 0
				this.onGround = true
			} else if (this.vy > 0 && prevY + HALF <= a.bt + 4) {
				this.y = a.bt - HALF
				this.vy = 0
			}
		}
		// horizontal: blocks stop the cube
		this.x = Math.max(HALF, this.x + this.vx * dt)
		for (const a of this.solids(this.x, this.y)) {
			if (this.vx > 0) this.x = a.l - HALF
			else if (this.vx < 0) this.x = a.rt + HALF
		}
		// hazards, pads and rings
		for (const b of things) {
			if (b.kind === "hazard" && !settings.noclip?.enabled && this.touches(b, HURT)) return this.die()
			if (b.kind === "special") {
				const key = Math.round(b.cx * 7 + b.cy * 13)
				const hit = this.touches(b, HALF)
				if (!hit) this.used.delete(key)
				else if (PADS[b.id] && !this.used.has(key)) {
					this.used.add(key)
					this.vy = PADS[b.id]
					this.onGround = false
				} else if (ORBS[b.id] && this.jumpEdge && !this.used.has(key)) {
					this.used.add(key)
					this.vy = ORBS[b.id]
					this.onGround = false
				}
			}
		}
	}

	private die() {
		this.dead = 0.6
		if (this.cube) this.cube.visible = false
	}

	private draw(dt: number) {
		if (!this.cube) return
		this.cube.visible = true
		this.cube.position.set(this.x, this.y)
		if (this.onGround) this.spin = Math.round(this.spin / (Math.PI / 2)) * (Math.PI / 2)
		else this.spin -= dt * 7
		this.cube.rotation = this.spin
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
