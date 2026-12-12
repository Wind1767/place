import * as PIXI from "pixi.js"
import * as PIXI_LAYERS from "@pixi/layers"
import { toast } from "../ui/notify"
import { floatAction } from "../ui/floatText"

import { vec, Vector } from "../utils/vector"
import { GdColor, getObjSettings, type GDObject } from "./object"
import {
    deleteObjectsFromLevel,
    refreshChunk,
    initChunkBehavior,
    CHUNK_SIZE,
    ChunkNode,
    getUsernameColors,
    getUsernameBadge,
} from "../backend/database"
import { clamp, wrap } from "../utils/math"

import { MAX_ZOOM, MIN_ZOOM, toastErrorTheme, toastSuccessTheme } from "../const"
import { api } from "../backend/init"
import { getTexture, pixiApp, rgbToHexnum, selectedObject } from "./app"
import { settings } from "../settings/settings"
import HITBOXES from "../hitboxes.json"
import { LazyHowl } from "../utils/audio"

const SONG_LENGTH = 250

export const LEVEL_BOUNDS = {
    start: vec(0, 0),
    end: vec(30 * Math.round(SONG_LENGTH * 10.3761348898), 30 * 80),
}
const GROUND_SCALE = (30 * 4.25) / 512
const GROUND_HEIGHT = 30 * 4.25

// Change the size of the build area (in grid cells). Must run before the editor is created.
export function setLevelBounds(cellsX: number, cellsY: number) {
    if (!(cellsX >= 1 && cellsY >= 1)) return
    LEVEL_BOUNDS.end = vec(30 * Math.round(cellsX), 30 * Math.round(cellsY))
}
export const levelCells = () => ({
    width: Math.round(LEVEL_BOUNDS.end.x / 30),
    height: Math.round(LEVEL_BOUNDS.end.y / 30),
})

export type ObjectInfo = {
    obj: GDObject
    dbname: string
}

export const SPAWN_POS = Math.random() * LEVEL_BOUNDS.end.x - 27 * 30

const BRIGHTNESS_SHADER = `
    varying mediump vec2 vTextureCoord;
    uniform sampler2D uSampler;

    void main(void) {
        gl_FragColor = texture2D(uSampler, vTextureCoord);
        float brightness = gl_FragColor.r * 0.2126 + gl_FragColor.g * 0.7152 + gl_FragColor.b * 0.0722;
        bool opaque = gl_FragColor.a > 0.1;
        
        gl_FragColor.r = (brightness * 0.5 + 0.5) * float(int(opaque));
        gl_FragColor.g = 0.0;
        gl_FragColor.b = 0.0;
    }
`
const BRIGTHNESS_FILTER = new PIXI.Filter(undefined, BRIGHTNESS_SHADER)

export class EditorNode extends PIXI.Container {
    public currentObjectTab: string = "blocks"
    public zoomLevel: number = 0
    public cameraPos: Vector = vec(0, 0)
    public objectPreview: GDObject | null = null
    public objectPreviewNode: ObjectNode | null = null
    public pendingObjects: GDObject[] = []
    // objects taken back by undo, newest last; any new staging clears it
    private redoStack: GDObject[] = []
    public pendingObjectNodes: ObjectNode[] = []
    // how many objects can be staged before pressing Place (swipe players get more)
    public maxPending: number = 99
    // ONE shared Graphics draws the yellow boxes of every staged object (a Graphics per object was heavy)
    public pendingBoxes: PIXI.Graphics
    // multi-select (marquee): selected placed objects, outlined by ONE shared Graphics
    public multiSelected: Map<string, { node: ObjectNode; chunk: string }> =
        new Map()
    public multiLayer: PIXI.Graphics
    // recoloured objects waiting for Place (key = "chunk:key")
    public pendingUpdates: Map<
        string,
        { chunk: string; key: string; obj: GDObject }
    > = new Map()
    // a marquee just ended: ignore the map object "pointerup" that comes with it
    public suppressSelectUntil: number = 0
    public layerGroup: PIXI_LAYERS.Group

    public deleteLabels: PIXI.Container

    public selectedObjectId: number = 1
    public selectedObjectNode: ObjectNode | null = null
    public selectedObjectChunk: string | null = null
    public nextSelectionZ: number = -1

    public selectableWorld: PIXI.Container
    public groundTiling: PIXI.TilingSprite
    public gridGraph: PIXI.Graphics

    public tooltip: TooltipNode

    public world: PIXI.Container

    public visibleChunks: Set<string> = new Set()
    toggleGround() {
        this.groundTiling.visible = !settings.hideGround.enabled
    }
    toggleGrid() {
        if (this.gridGraph) this.gridGraph.visible = !!settings.showGrid.enabled
    }
    toggleDecoObjects() {
        for (
            let x = LEVEL_BOUNDS.start.x;
            x <= LEVEL_BOUNDS.end.x;
            x += CHUNK_SIZE.x
        ) {
            for (
                let y = LEVEL_BOUNDS.start.y;
                y <= LEVEL_BOUNDS.end.y;
                y += CHUNK_SIZE.y
            ) {
                const i = x / 20 / 30
                const j = y / 20 / 30
                const chunkName = `${i},${j}`

                const chunk = this.world.getChildByName(chunkName) as ChunkNode
                const selectablechunk = this.selectableWorld.getChildByName(
                    chunkName
                ) as ChunkNode
                if (chunk.loaded) {
                    for (const object of chunk.children) {
                        const obj = getObjSettings(
                            (object as ObjectNode).obj.id
                        )
                        if (!(obj.nondeco || obj.solid)) {
                            object.visible = !settings.hideDecoObjects.enabled
                        }
                        selectablechunk.getChildByName(object.name).visible =
                            object.visible
                    }
                }
            }
        }
    }

    toggleHitboxes() {
        const show = !!settings.showHitboxes?.enabled
        for (const chunk of this.world.children) {
            const c = chunk as ChunkNode
            if (!c.loaded) continue
            for (const object of c.children) (object as ObjectNode).setHitbox?.(show)
        }
    }

    toggleDangerObjects() {
        for (
            let x = LEVEL_BOUNDS.start.x;
            x <= LEVEL_BOUNDS.end.x;
            x += CHUNK_SIZE.x
        ) {
            for (
                let y = LEVEL_BOUNDS.start.y;
                y <= LEVEL_BOUNDS.end.y;
                y += CHUNK_SIZE.y
            ) {
                const i = x / 20 / 30
                const j = y / 20 / 30
                const chunkName = `${i},${j}`

                const chunk = this.world.getChildByName(chunkName) as ChunkNode
                const selectablechunk = this.selectableWorld.getChildByName(
                    chunkName
                ) as ChunkNode
                if (chunk.loaded) {
                    for (const object of chunk.children) {
                        const o = object as ObjectNode
                        resetObjectColors(o)

                        const obj = getObjSettings(o.obj.id)
                        if (settings.showDanger.enabled)
                            selectablechunk.getChildByName(
                                object.name
                            ).visible = obj.danger || obj.solid
                        else
                            selectablechunk.getChildByName(
                                object.name
                            ).visible = true
                    }
                }
            }
        }
    }

    updateVisibleChunks(app: PIXI.Application) {
        const prev = this.visibleChunks

        const worldScreenStart = this.toWorld(
            vec(0, 0),
            vec(app.screen.width, app.screen.height)
        ).clamped(LEVEL_BOUNDS.start, LEVEL_BOUNDS.end)
        const worldScreenEnd = this.toWorld(
            vec(app.screen.width, app.screen.height),
            vec(app.screen.width, app.screen.height)
        ).clamped(LEVEL_BOUNDS.start, LEVEL_BOUNDS.end)
        const camRect = {
            x: worldScreenStart.x,
            y: worldScreenStart.y,
            width: Math.abs(worldScreenEnd.x - worldScreenStart.x),
            height: Math.abs(worldScreenEnd.y - worldScreenStart.y),
        }
        const startChunk = vec(
            Math.floor(camRect.x / CHUNK_SIZE.x),
            Math.floor(camRect.y / CHUNK_SIZE.y)
        )
        const endChunk = vec(
            Math.floor((camRect.x + camRect.width) / CHUNK_SIZE.x),
            Math.floor((camRect.y - camRect.height) / CHUNK_SIZE.y)
        )
        const chunksWidth = Math.abs(endChunk.x - startChunk.x) + 1
        const chunksHeight = Math.abs(endChunk.y - startChunk.y) + 1
        //console.log(camRect, startChunk, chunksWidth, chunksHeight)
        let chunks = new Set<string>()
        for (let x = 0; x < chunksWidth; x++) {
            for (let y = 0; y < chunksHeight; y++) {
                chunks.add(`${startChunk.x + x},${startChunk.y - y}`)
            }
        }

        this.visibleChunks = chunks
        this.visibleChunks.forEach((chunk) => {
            ;(this.world.getChildByName(chunk) as ChunkNode).lastTimeVisible =
                Date.now()
        })
        //console.log(chunks, startChunk, endChunk)

        const removed_chunks = new Set([...prev].filter((x) => !chunks.has(x)))
        const added_chunks = new Set([...chunks].filter((x) => !prev.has(x)))

        removed_chunks.forEach((chunk) => {
            // dont render this chunk
            this.world.getChildByName(chunk).visible = false
        })

        added_chunks.forEach((chunk) => {
            // render this chunk
            this.world.getChildByName(chunk).visible = true
            if (!(this.world.getChildByName(chunk) as ChunkNode).loaded) {
                ;(this.world.getChildByName(chunk) as ChunkNode).load()
            }
        })
    }

    unloadOffscreenChunks() {
        if (this.obamaEndingStart != null) {
            return
        }
        let unloaded = 0

        for (
            let x = LEVEL_BOUNDS.start.x;
            x <= LEVEL_BOUNDS.end.x;
            x += CHUNK_SIZE.x
        ) {
            for (
                let y = LEVEL_BOUNDS.start.y;
                y <= LEVEL_BOUNDS.end.y;
                y += CHUNK_SIZE.y
            ) {
                const i = x / 20 / 30
                const j = y / 20 / 30
                const chunkName = `${i},${j}`
                if (!this.visibleChunks.has(chunkName)) {
                    const timestamp = (
                        this.world.getChildByName(chunkName) as ChunkNode
                    ).lastTimeVisible
                    if (
                        Date.now() - timestamp > 1000 * 30 &&
                        (this.world.getChildByName(chunkName) as ChunkNode)
                            .loaded
                    ) {
                        ;(
                            this.world.getChildByName(chunkName) as ChunkNode
                        ).unload()
                        unloaded++
                    }
                }
            }
        }
        if (unloaded != 0) console.log(`Unloaded ${unloaded} chunks`)
    }

    removePreview() {
        if (this.objectPreviewNode != null) {
            this.objectPreview = null
            this.objectPreviewNode.destroy()
            this.objectPreviewNode = null
        }
    }

    // Stage locally for immediate visual feedback. Nothing reaches the server until Place.
    stagePendingObject(obj: GDObject, redraw = true, force = false) {
        if (!force && this.pendingObjects.length >= this.maxPending) {
            throw new Error(
                `You can stage up to ${this.maxPending + 1} objects per placement`
            )
        }
        this.redoStack = []
        this.addStaged(obj)
        if (redraw) this.redrawPendingBoxes()
    }

    private addStaged(obj: GDObject) {
        const copy = obj.clone()
        this.pendingObjects.push(copy)

        const node = new ObjectNode(copy, this.layerGroup, null)
        node.name = `pending-${this.pendingObjectNodes.length}-${Date.now()}`
        node.mainSprite().tint = 0x00ff00 // staged objects look like selected ones
        node.detailSprite().tint = 0x00ff00
        node.mainSprite().alpha = 1
        node.detailSprite().alpha = 1
        this.pendingObjectNodes.push(node)
        this.addChild(node)
    }

    canUndo(): boolean {
        return this.pendingObjects.length > 0
    }

    canRedo(): boolean {
        return this.redoStack.length > 0
    }

    // take back the last staged object
    undoPending(): boolean {
        const obj = this.pendingObjects.pop()
        const node = this.pendingObjectNodes.pop()
        if (!obj || !node) return false
        node.destroy({ children: true })
        this.redoStack.push(obj)
        this.redrawPendingBoxes()
        return true
    }

    redoPending(): boolean {
        const obj = this.redoStack.pop()
        if (!obj) return false
        this.addStaged(obj)
        this.redrawPendingBoxes()
        return true
    }

    redrawPendingBoxes() {
        const g = this.pendingBoxes
        if (!g) return
        g.clear()
        if (!this.pendingObjects.length) return
        // same look as swipe-selected objects: a green layer, NO outline (an outline only if the player turned
        // "Show outline around objects" on)
        // nothing is drawn over them any more: the nodes themselves are tinted green (see stagePendingObject)
    }

    clearPendingObjects() {
        for (const node of this.pendingObjectNodes) {
            node.destroy({ children: true })
        }
        this.pendingObjectNodes = []
        this.pendingObjects = []
        this.redoStack = []
        this.redrawPendingBoxes()
    }

    // the first n staged objects were accepted by the server: drop them from the staging area
    shiftPendingObjects(n: number) {
        const nodes = this.pendingObjectNodes.splice(0, n)
        this.pendingObjects.splice(0, n)
        this.redoStack = []
        for (const node of nodes) node.destroy({ children: true })
        this.redrawPendingBoxes()
    }

    // ------------------------------------------------------------------
    // multi-select (swipe players only: the Editor decides who can use it)
    // ------------------------------------------------------------------
    multiKey(chunk: string, key: string) {
        return `${chunk}:${key}`
    }

    multiList() {
        const out: { node: ObjectNode; chunk: string; key: string }[] = []
        for (const [k, v] of this.multiSelected) {
            if (v.node.destroyed) {
                this.multiSelected.delete(k)
                continue
            }
            out.push({ node: v.node, chunk: v.chunk, key: v.node.name })
        }
        return out
    }

    multiCount() {
        return this.multiList().length
    }

    multiRemove(chunk: string, key: string) {
        if (this.multiSelected.delete(this.multiKey(chunk, key)))
            this.redrawMulti()
    }

    clearMulti() {
        if (!this.multiSelected.size) return
        for (const { node } of this.multiSelected.values()) if (!node.destroyed && node !== this.selectedObjectNode) resetObjectColors(node)
        this.multiSelected.clear()
        this.redrawMulti()
    }

    // GD style: a selected object is tinted green, exactly like the single selection (no box is drawn)
    redrawMulti() {
        this.multiLayer?.clear()
        for (const { node } of this.multiList()) {
            node.mainSprite().tint = 0x00ff00
            node.detailSprite().tint = 0x00ff00
            node.mainSprite().alpha = 1.0
            node.detailSprite().alpha = 1.0
        }
    }

    // add (or, when toggle is set, flip) one object in the selection
    addToSelection(node: ObjectNode, chunk: string, max: number, toggle = false) {
        const k = this.multiKey(chunk, node.name)
        if (this.multiSelected.has(k)) {
            if (toggle) {
                this.multiSelected.delete(k)
                resetObjectColors(node)
                this.redrawMulti()
            }
            return false
        }
        // the single selection joins the group first, so nothing that was selected is dropped
        if (this.selectedObjectNode && !this.selectedObjectNode.destroyed && this.selectedObjectChunk) {
            if (this.selectedObjectNode === node) return false
            this.multiSelected.set(this.multiKey(this.selectedObjectChunk, this.selectedObjectNode.name), { node: this.selectedObjectNode, chunk: this.selectedObjectChunk })
            this.selectedObjectNode = null
            this.selectedObjectChunk = null
        }
        if (this.multiSelected.size >= max) return false
        this.multiSelected.set(k, { node, chunk })
        this.redrawMulti()
        return true
    }

    // swipe: select every object the finger passed over between two world points (added to the current selection)
    selectAlong(a: Vector, b: Vector, max: number) {
        const x1 = Math.min(a.x, b.x) - 40, x2 = Math.max(a.x, b.x) + 40
        const y1 = Math.min(a.y, b.y) - 40, y2 = Math.max(a.y, b.y) + 40
        const dx = b.x - a.x, dy = b.y - a.y
        const len2 = dx * dx + dy * dy
        let added = 0
        for (const chunk of this.world.children) {
            const cn = chunk as ChunkNode
            if (!cn.loaded || !cn.visible) continue
            for (const child of cn.children) {
                const node = child as ObjectNode
                if (!(node instanceof ObjectNode) || node.destroyed || !node.visible) continue
                if (node.x < x1 || node.x > x2 || node.y < y1 || node.y > y2) continue
                const t = len2 ? Math.max(0, Math.min(1, ((node.x - a.x) * dx + (node.y - a.y) * dy) / len2)) : 0
                const hw = Math.max(15, Math.abs(node.mainSprite().width * node.scale.x) / 2)
                const hh = Math.max(15, Math.abs(node.mainSprite().height * node.scale.y) / 2)
                if (Math.abs(node.x - (a.x + dx * t)) > hw || Math.abs(node.y - (a.y + dy * t)) > hh) continue
                if (this.addToSelection(node, cn.name, max)) added++
            }
        }
        return added
    }

    // select every placed object whose centre is inside the rectangle (world coordinates)
    selectRect(
        a: Vector,
        b: Vector,
        max: number,
        additive = false
    ): { count: number; capped: boolean } {
        const x1 = Math.min(a.x, b.x)
        const x2 = Math.max(a.x, b.x)
        const y1 = Math.min(a.y, b.y)
        const y2 = Math.max(a.y, b.y)
        this.deselectObject()
        if (!additive) this.clearMulti()
        let capped = false
        outer: for (const chunk of this.world.children) {
            const cn = chunk as ChunkNode
            if (!cn.loaded || !cn.visible) continue
            // skip chunks that cannot overlap the rectangle
            for (const child of cn.children) {
                const node = child as ObjectNode
                if (!(node instanceof ObjectNode) || node.destroyed) continue
                if (!node.visible) continue
                const px = node.x
                const py = node.y
                if (px < x1 || px > x2 || py < y1 || py > y2) continue
                const k = this.multiKey(cn.name, node.name)
                if (this.multiSelected.has(k)) continue
                if (this.multiSelected.size >= max) {
                    capped = true
                    break outer
                }
                this.multiSelected.set(k, { node, chunk: cn.name })
            }
        }
        this.redrawMulti()
        return { count: this.multiSelected.size, capped }
    }

    // change the colour of every selected object NOW (local), sent to the server on Place
    recolorSelection(fn: (o: GDObject) => void) {
        let changed = 0
        for (const { node, chunk, key } of this.multiList()) {
            if (!getObjSettings(node.obj.id).tintable) continue
            const next = node.obj.clone()
            fn(next)
            node.obj = next
            node.update(next)
            resetObjectColors(node)
            this.pendingUpdates.set(this.multiKey(chunk, key), {
                chunk,
                key,
                obj: next,
            })
            changed++
        }
        this.redrawMulti()
        return changed
    }

    takePendingUpdates() {
        return [...this.pendingUpdates.values()]
    }

    dropPendingUpdates(keys: { chunk: string; key: string }[]) {
        for (const k of keys) this.pendingUpdates.delete(this.multiKey(k.chunk, k.key))
    }

    setObjectsSelectable(willYouMakeThemSelectable: boolean) {
        this.selectableWorld.visible = willYouMakeThemSelectable
    }
    deselectObject() {
        if (this.selectedObjectNode != null) {
            selectedObject.set(null)
            this.selectedObjectNode.getChildByName("select_box")?.destroy()
            resetObjectColors(this.selectedObjectNode)
            this.selectedObjectNode = null
            this.selectedObjectChunk = null
        }
    }
    // Delete the multi-selection (if any) or the single selected object.
    // Everything disappears locally at once; ONE request (delete-batch) tells the server.
    deleteSelectedObject(then, els) {
        const targets: { chunk: string; key: string }[] = []
        const multi = this.multiList()
        if (multi.length) {
            for (const m of multi) targets.push({ chunk: m.chunk, key: m.key })
        } else if (this.selectedObjectNode != null && this.selectedObjectChunk) {
            targets.push({
                chunk: this.selectedObjectChunk,
                key: this.selectedObjectNode.name,
            })
        }
        if (!targets.length) return false

        this.deselectObject()
        this.multiSelected.clear()
        this.redrawMulti()

        const chunks = new Set<string>()
        // where the objects were, for the floating "Deleted by ..." text
        const spots: { x: number; y: number }[] = []
        for (const t of targets) {
            chunks.add(t.chunk)
            this.pendingUpdates.delete(this.multiKey(t.chunk, t.key))
            const chunk = this.world.getChildByName(t.chunk) as ChunkNode | null
            const node = chunk?.getChildByName(t.key)
            if (node) spots.push({ x: node.x, y: node.y })
            if (chunk?.removeObject && node) chunk.removeObject(t.key)
        }

        const items: { objId: string; chunkId: string }[] = targets.map((t) => ({
            objId: t.key,
            chunkId: t.chunk,
        }))
        const send = async () => {
            // the server takes up to 100 per request
            for (let i = 0; i < items.length; i += 100)
                await deleteObjectsFromLevel(items.slice(i, i + 100))
        }
        send()
            .then(() => {
                floatAction("Deleted", spots)
                then()
            })
            .catch(async (err) => {
                console.log(err)
                // put back what the server did not delete
                for (const c of chunks) await refreshChunk(c)
                toast.push(
                    `Failed to delete object! (${err.message})`,
                    toastErrorTheme
                )
                els()
            })
        return true
    }

    correctObject() {
        if (this.objectPreview != null) {
            this.objectPreview.x = clamp(
                this.objectPreview.x,
                LEVEL_BOUNDS.start.x,
                LEVEL_BOUNDS.end.x
            )
            this.objectPreview.y = clamp(
                this.objectPreview.y,
                LEVEL_BOUNDS.start.y,
                LEVEL_BOUNDS.end.y
            )
            this.objectPreview.rotation = wrap(
                this.objectPreview.rotation,
                0,
                360
            )
            this.objectPreview.scale = clamp(this.objectPreview.scale, 0.5, 2)

            if (
                this.objectPreview.mainColor.blending ||
                this.objectPreview.detailColor.blending
            ) {
                this.objectPreview.zOrder =
                    this.objectPreview.zOrder > BLENDING_LAYER_CUTOFF ? 120 : -1
            } else {
                this.objectPreview.zOrder = clamp(
                    this.objectPreview.zOrder,
                    1,
                    100
                )
            }
        }
    }

    updateObjectPreview() {
        this.correctObject()
        if (this.objectPreview == null) return

        // same object type: just update the existing node (no destroy + rebuild of 2 sprites per click)
        const node = this.objectPreviewNode
        if (
            node != null &&
            !node.destroyed &&
            node.obj.id === this.objectPreview.id
        ) {
            node.obj = this.objectPreview
            node.update(this.objectPreview)
            return
        }

        if (node != null) node.destroy()
        this.objectPreviewNode = new ObjectNode(
            this.objectPreview,
            this.layerGroup,
            null
        )
        const box = new PIXI.Graphics()
        box.name = "box"
        box.visible = true // green cover always; the outline inside is drawn only when the setting is on

        this.objectPreviewNode.addChild(box)
        this.addChild(this.objectPreviewNode)
    }

    constructor(app: PIXI.Application, editorPosition) {
        super()

        this.cameraPos = vec(editorPosition.x ?? 0, editorPosition.y ?? 0)
        this.zoomLevel = editorPosition.zoom ?? 0

        this.gridGraph = new PIXI.Graphics()
        this.gridGraph.name = "editor-grid"
        this.gridGraph.visible = settings.showGrid?.enabled ?? true
        this.addChild(this.gridGraph)

        this.gridGraph.clear()
        for (let x = 0; x <= LEVEL_BOUNDS.end.x; x += 30) {
            this.gridGraph
                .lineStyle(1.0 / this.zoom(), 0x000000, 0.35)
                .moveTo(x, LEVEL_BOUNDS.start.y)
                .lineTo(x, LEVEL_BOUNDS.end.y)
        }
        for (let y = 0; y <= LEVEL_BOUNDS.end.y; y += 30) {
            this.gridGraph
                .lineStyle(1.0 / this.zoom(), 0x000000, 0.35)
                .moveTo(LEVEL_BOUNDS.start.x, y)
                .lineTo(LEVEL_BOUNDS.end.x, y)
        }

        this.world = new PIXI.Container()
        this.addChild(this.world)
        this.world.sortableChildren = true

        // console.log("aaaaaaaaa", app, this)
        // const countDown = new CountDownNode(
        //     app,
        //     this,
        //     clamp(
        //         editorPosition.x - 27 * 30,
        //         0,
        //         LEVEL_BOUNDS.end.x - 27 * 30 * 2
        //     )
        // )
        // this.addChild(countDown)

        this.selectableWorld = new PIXI.Container()
        this.addChild(this.selectableWorld)
        this.selectableWorld.sortableChildren = true

        this.groundTiling = new PIXI.TilingSprite(
            PIXI.Texture.from("/world/ground.png"),
            LEVEL_BOUNDS.end.x,
            512 * GROUND_SCALE
        )
        this.groundTiling.tileScale.y = -GROUND_SCALE
        this.groundTiling.tileScale.x = GROUND_SCALE
        this.groundTiling.anchor.y = 1
        this.groundTiling.tint = 0x287dff

        this.addChild(this.groundTiling)

        let groundLine = PIXI.Sprite.from("/gd/world/ground_line.png")
        groundLine.anchor.set(0.5, 1)
        this.addChild(groundLine)

        // ground and its line are not limited to the build area

        this.layerGroup = new PIXI_LAYERS.Group(0, true)
        this.addChild(new PIXI_LAYERS.Layer(this.layerGroup))
        let selectableLayerGroup = new PIXI_LAYERS.Group(0, true)
        this.addChild(new PIXI_LAYERS.Layer(selectableLayerGroup))

        // this.layerGroup

        this.groundTiling.parentGroup = this.layerGroup
        this.groundTiling.zOrder = 150
        groundLine.parentGroup = this.layerGroup
        groundLine.zOrder = 150

        let obama = new PIXI.Sprite(PIXI.Texture.EMPTY) // /obama.jpg does not exist: an empty texture avoids a 404 on every load
        obama.anchor.set(0.5)
        obama.position.set(LEVEL_BOUNDS.end.x, LEVEL_BOUNDS.end.y)
        obama.scale.set(0.01)

        this.addChild(obama)

        obama.parentGroup = this.layerGroup
        obama.zOrder = -100000

        initChunkBehavior(
            this,
            this.world,
            this.selectableWorld,
            this.layerGroup,
            selectableLayerGroup
        )
        this.updateVisibleChunks(app)

        this.tooltip = new TooltipNode()
        this.addChild(this.tooltip)

        this.deleteLabels = new PIXI.Container()
        this.addChild(this.deleteLabels)

        // shared overlays, drawn above every object
        this.pendingBoxes = new PIXI.Graphics()
        this.pendingBoxes.parentGroup = this.layerGroup
        this.pendingBoxes.zOrder = 500
        this.addChild(this.pendingBoxes)
        this.multiLayer = new PIXI.Graphics()
        this.multiLayer.parentGroup = this.layerGroup
        this.multiLayer.zOrder = 501
        this.addChild(this.multiLayer)

        setInterval(() => {
            this.unloadOffscreenChunks()
        }, 10000)

        app.ticker.add(() => {
            if (this.obamaEndingStart != null) {
                return
            }
            this.cameraPos = this.cameraPos.clamped(
                LEVEL_BOUNDS.start,
                LEVEL_BOUNDS.end
            )

            const prev_values = [this.position.x, this.position.y, this.scale.x]

            this.position.x = -this.cameraPos.x * this.zoom()
            this.position.y = -this.cameraPos.y * this.zoom()
            this.scale.set(this.zoom())

            if (
                prev_values[0] != this.position.x ||
                prev_values[1] != this.position.y ||
                prev_values[2] != this.scale.x
            ) {
                this.updateVisibleChunks(app)
            }

            //console.log(this.scale, prev_values[2])

            if (prev_values[2] != this.scale.x) {
                this.redrawPendingBoxes()
                this.redrawMulti()
                this.gridGraph.clear()
                for (let x = 0; x <= LEVEL_BOUNDS.end.x; x += 30) {
                    this.gridGraph
                        .lineStyle(1.0 / this.zoom(), 0x000000, 0.35)
                        .moveTo(x, LEVEL_BOUNDS.start.y)
                        .lineTo(x, LEVEL_BOUNDS.end.y)
                }
                for (let y = 0; y <= LEVEL_BOUNDS.end.y; y += 30) {
                    this.gridGraph
                        .lineStyle(1.0 / this.zoom(), 0x000000, 0.35)
                        .moveTo(LEVEL_BOUNDS.start.x, y)
                        .lineTo(LEVEL_BOUNDS.end.x, y)
                }
            }

            let to_delete = []
            this.deleteLabels.children.forEach((label) => {
                const del = (label as DeleteObjectLabel).update()
                if (del) {
                    to_delete.push(label)
                }
            })

            //console.log(to_delete)

            to_delete.forEach((label) => {
                label.destroy()
            })

            groundLine.position.x = this.cameraPos.x

            // ground is infinite sideways: a sprite wider than the screen follows the camera
            // and the texture is scrolled so the pattern stays fixed in the world
            {
                const halfW = window.innerWidth / this.zoom() / 2 + 300
                this.groundTiling.width = halfW * 2
                this.groundTiling.x = this.cameraPos.x - halfW
                this.groundTiling.tilePosition.x = -this.groundTiling.x
            }

            if (this.objectPreviewNode != null) {
                let box = this.objectPreviewNode.getChildByName(
                    "box"
                ) as PIXI.Graphics
                let [width, height] = [
                    this.objectPreviewNode.mainSprite().width,
                    this.objectPreviewNode.mainSprite().height,
                ]
                box.clear()
                // the object being placed looks like a selected object: tinted green, full opacity, no outline
                this.objectPreviewNode.mainSprite().tint = 0x00ff00
                this.objectPreviewNode.detailSprite().tint = 0x00ff00
                this.objectPreviewNode.mainSprite().alpha = 1
                this.objectPreviewNode.detailSprite().alpha = 1
            }

            this.tooltip.zoom = this.zoomLevel

            function easeInOutQuad(x: number): number {
                x = clamp(x, 0, 1)
                return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2
            }

            function easeOutSine(x: number): number {
                return Math.sin((x * Math.PI) / 2)
            }

            function easeInExpo(x: number): number {
                return x === 0 ? 0 : Math.pow(2, 10 * x - 10)
            }

            function easeInQuad(x: number): number {
                return x * x
            }

            if (this.obamaAnimStart != null) {
                const d = Date.now() - this.obamaAnimStart
                this.zoomLevel = -easeOutSine(Math.min(d / 35000, 1)) * 8

                this.cameraPos = LEVEL_BOUNDS.end //.add(vec().mult(easeOutSine(Math.min(d / 35000, 1))))

                obama.rotation = obama.rotation * 0.99
                obama.skew.x = obama.skew.x * 0.99

                this.ominousSound.volume(Math.min(d / 35000, 1) * 3 + 0.1)

                let obamaSize = 0.15
                if (d > 8000) {
                    const dd = (d - 6000) / 20000
                    const eased = easeInQuad(Math.min(dd, 1))
                    obamaSize = 0.15 + eased * 0.35
                    obama.tint = rgbToHexnum([1 - eased, 1, 1])
                    obama.position = LEVEL_BOUNDS.end.plus(
                        vec(
                            150 + (Math.random() * 10 - 5) * eased,
                            150 + (Math.random() * 10 - 5) * eased
                        )
                    )
                }

                obama.scale.x = (obama.scale.x - obamaSize) * 0.99 + obamaSize
                obama.scale.y = (obama.scale.y + obamaSize) * 0.99 - obamaSize
                if (d > 3000) {
                    obama.zOrder = 1000
                }
                if (d > 1000 && d <= 3000) {
                    const dd = (d - 1000) / 2000
                    const eased = easeInOutQuad(dd)

                    obama.position.set(
                        LEVEL_BOUNDS.end.x + 300 * eased,
                        LEVEL_BOUNDS.end.y + 300 * eased
                    )
                }
                if (d > 3000 && d <= 5000) {
                    const dd = (d - 3000) / 2000
                    const eased = easeInOutQuad(dd)

                    obama.position.set(
                        LEVEL_BOUNDS.end.x + 300 - 150 * eased,
                        LEVEL_BOUNDS.end.y + 300 - 150 * eased
                    )
                }

                if (d > 6000) {
                    // loop over the top right 2x2 chunks
                    for (let x = 0; x < 3; x++) {
                        for (let y = 0; y < 3; y++) {
                            const i =
                                Math.floor(LEVEL_BOUNDS.end.x / CHUNK_SIZE.x) -
                                x
                            const j =
                                Math.floor(LEVEL_BOUNDS.end.y / CHUNK_SIZE.y) -
                                y
                            const chunk = this.world.getChildByName(
                                `${i},${j}`
                            ) as ChunkNode
                            if (chunk != null)
                                chunk.children.forEach((child) => {
                                    const c = child as ObjectNode
                                    const dist = Math.sqrt(
                                        (c.obj.x - LEVEL_BOUNDS.end.x - 150) **
                                            2 +
                                            (c.obj.y -
                                                LEVEL_BOUNDS.end.y -
                                                150) **
                                                2
                                    )

                                    const random =
                                        ((c.obj.x * 102363.271 +
                                            c.obj.y * 123123.123) %
                                            2) -
                                        1

                                    const dd = clamp(
                                        (d - 6000) / 2000 - dist / 200,
                                        0,
                                        1
                                    )
                                    const eased = easeInExpo(dd)

                                    const vecToObama = vec(
                                        LEVEL_BOUNDS.end.x + 150 - c.obj.x,
                                        LEVEL_BOUNDS.end.y + 150 - c.obj.y
                                    )

                                    c.position.set(
                                        c.obj.x + vecToObama.x * eased,
                                        c.obj.y + vecToObama.y * eased
                                    )

                                    c.rotation =
                                        c.rotation + random * eased * 0.1

                                    //c.alpha = 1 - dd
                                })
                        }
                    }
                }
            } else {
                obama.rotation += 0.01
                obama.skew.x += 0.006
                obama.scale.x = Math.cos(obama.rotation) * 0.1
                obama.scale.y = Math.sin(obama.rotation) * 0.05

                obama.rotation = obama.rotation % (Math.PI * 2)
                obama.skew.x = obama.skew.x % (Math.PI * 2)
            }
        })
    }

    public ominousSound = new LazyHowl({
        src: ["space_sounds.mp3"],
        volume: 0.1,
    })

    zoom() {
        return 2 ** (this.zoomLevel / 8)
    }

    toWorld(v: Vector, screenSize: Vector) {
        let pos = v.minus(screenSize.div(2)).div(this.zoom())
        pos.y *= -1
        pos = pos.plus(this.cameraPos)
        return pos
    }

    // inverse of toWorld: world position -> pixels inside the canvas
    toScreen(w: Vector, screenSize: Vector) {
        let p = w.minus(this.cameraPos)
        p.y *= -1
        return p.mult(this.zoom()).plus(screenSize.div(2))
    }

    public obamaAnimStart = null
    obamaAnim() {
        console.log("hi")
        // this.ominousSound.play()
        // this.obamaAnimStart = Date.now()
    }

    public obamaEndingStart = null
}
const BLENDING_LAYER_CUTOFF = 45
// editor layers: with a layer chosen (0-5) the objects of the other layers are drawn faded. -1 = show everything.
export const view = { layer: -1 }
export const OTHER_LAYER_ALPHA = 0.2
export class ObjectNode extends PIXI.Container {
    isHovering: boolean = false
    mainColor: GdColor = new GdColor("ffffff", false, 1.0)
    detailColor: GdColor = new GdColor("ffffff", false, 1.0)

    constructor(
        /// drean iubstaity
        public obj: GDObject,
        layerGroup: PIXI_LAYERS.Group,
        // tooltip will be null only on the preview object
        tooltip: TooltipNode | null
    ) {
        super()
        let mainSprite = new PIXI.Sprite(
            getTexture(`/gd/objects/main/${obj.id}.png`)
        )

        this.parentGroup = layerGroup
        mainSprite.interactive = true

        mainSprite.anchor.set(0.5)
        mainSprite.scale.set(0.25, -0.25)

        this.addChild(mainSprite)

        const showTooltip = () => {
            this.isHovering = true

            let t = setTimeout(() => {
                if (this.isHovering && tooltip && !document.body.classList.contains("playtesting")) {
                    tooltip.update(this)
                }

                clearTimeout(t)
            }, 250)
        }

        const hideTooltip = () => {
            this.isHovering = false

            if (tooltip) {
                tooltip.visible = false
                tooltip.unHighlight()
            }
        }

        let detailSprite = new PIXI.Sprite(
            getTexture(`/gd/objects/detail/${obj.id}.png`)
        )
        detailSprite.interactive = true

        detailSprite.anchor.set(0.5)
        detailSprite.scale.set(0.25, -0.25)

        for (let sprite of [mainSprite, detailSprite]) {
            sprite.on("mouseover", showTooltip)
            sprite.on("touchstart", showTooltip)

            sprite.on("touchend", hideTooltip)
            sprite.on("mouseout", hideTooltip)
        }

        this.addChild(detailSprite)

        // performance: most objects have no detail image. A sprite that draws nothing should not be hit-tested on
        // every pointer move, so it only becomes interactive once (and if) its texture really loaded.
        {
            const dt = detailSprite.texture
            if (!dt.valid) {
                detailSprite.interactive = false
                dt.baseTexture.once("loaded", () => {
                    if (dt.valid && !detailSprite.destroyed) detailSprite.interactive = true
                })
            }
        }

        this.update(obj)
        if (settings.showHitboxes?.enabled) this.setHitbox(true)
    }

    // Hitbox overlay (setting "Show hitboxes"). The Graphics lives in the object's own space, so it is rotated, scaled
    // and flipped together with the object. Red = hazard, blue = solid, yellow = pad / ring.
    hitboxGfx: PIXI.Graphics | null = null
    setHitbox(show: boolean) {
        const box = (HITBOXES as any)[this.obj.id]
        if (!show || !box) {
            if (this.hitboxGfx) this.hitboxGfx.visible = false
            return
        }
        if (!this.hitboxGfx) {
            // like Geometry Dash: thin outlines only. Red = hazard, blue = solid, green = pads / rings / portals
            const color = box.k === "hazard" ? 0xff0000 : box.k === "solid" ? 0x0000ff : 0x00ff00
            const g = new PIXI.Graphics()
            g.lineStyle(1, color, 1)
            if (box.r) g.drawCircle(0, 0, box.r)
            else g.drawRect(-box.w / 2, -box.h / 2, box.w, box.h)
            g.interactive = false
            this.hitboxGfx = g
            this.addChild(g)
        }
        this.hitboxGfx.visible = true
    }

    getObjInfo(): ObjectInfo {
        return {
            obj: this.obj,
            dbname: this.name,
        }
    }

    update(obj: GDObject) {
        this.scale.set(obj.scale)
        if (obj.flip) {
            this.scale.x *= -1
        }
        this.rotation = -(obj.rotation * Math.PI) / 180.0
        this.position.set(obj.x, obj.y)

        if (obj.mainColor.hex) this.setMainColor(obj.mainColor)
        if (obj.detailColor.hex) this.setDetailColor(obj.detailColor)

        if (obj.mainColor.blending || obj.detailColor.blending) {
            this.zOrder = obj.zOrder > BLENDING_LAYER_CUTOFF ? 120 : -1
        } else {
            this.zOrder = obj.zOrder
        }
        this.zOrder += (obj.zLayer || 0) * 1000 // GD z layers: B4..T3 stack as whole bands
        this.alpha = view.layer < 0 || (obj.editorLayer || 0) === view.layer ? 1 : OTHER_LAYER_ALPHA

        if (obj.mainColor.blending) {
            this.mainSprite().blendMode = PIXI.BLEND_MODES.ADD
        } else {
            this.mainSprite().blendMode = PIXI.BLEND_MODES.NORMAL
        }
        if (obj.detailColor.blending) {
            this.detailSprite().blendMode = PIXI.BLEND_MODES.ADD
        } else {
            this.detailSprite().blendMode = PIXI.BLEND_MODES.NORMAL
        }

        if (obj.mainColor.opacity)
            this.mainSprite().alpha = obj.mainColor.opacity
        else this.mainSprite().alpha = 1.0

        if (obj.detailColor.opacity)
            this.detailSprite().alpha = obj.detailColor.opacity
        else this.detailSprite().alpha = 1.0
        this.syncText()
    }

    mainSprite() {
        return this.getChildAt(0) as PIXI.Sprite
    }
    detailSprite() {
        return this.getChildAt(1) as PIXI.Sprite
    }

    setMainColor(color: GdColor) {
        this.mainColor = color
        this.mainSprite().tint = parseInt(color.hex, 16)
        this.syncText()
    }

    // text object (914): once it has a text, the letters replace the "A" icon (the icon stays as the invisible hit area)
    syncText() {
        const o = this.obj
        let t = this.getChildByName("txt") as PIXI.Text | null
        if (o.id !== 914 || !o.text) {
            if (t) t.visible = false
            this.mainSprite().renderable = true
            return
        }
        if (!t) {
            t = new PIXI.Text(o.text, { fontFamily: "Pusab", fontSize: 96, fill: 0xffffff })
            t.name = "txt"
            t.anchor.set(0.5)
            t.scale.set(0.25, -0.25) // like the sprites: 4x resolution, y axis points up
            this.addChild(t)
        }
        if (t.text !== o.text) t.text = o.text
        t.visible = true
        t.tint = parseInt(this.mainColor.hex || "ffffff", 16)
        t.alpha = this.mainColor.opacity || 1
        t.blendMode = this.mainColor.blending ? PIXI.BLEND_MODES.ADD : PIXI.BLEND_MODES.NORMAL
        this.mainSprite().renderable = false
    }

    setDetailColor(color: GdColor) {
        this.detailColor = color
        this.detailSprite().tint = parseInt(color.hex, 16)
    }
}

let userPlacedCache = {}

class TooltipNode extends PIXI.Graphics {
    badgeSp: PIXI.Sprite | null = null
    text: PIXI.Text
    nameText: PIXI.Text
    public zoom: number = 1
    public show: boolean = false

    currentObject: ObjectNode | null = null

    constructor() {
        super()

        // Geometry Dash look: Pusab text with a black outline on a blue-grey panel with a white frame and a little pointer
        const style = (fill: number | string) => ({
            fontFamily: ["Pusab", "Cabin", "sans-serif"],
            fontSize: 12,
            fill,
            stroke: 0x000000,
            strokeThickness: 3,
            lineJoin: "round" as const,
            align: "left" as const,
            padding: 4, // Pusab's capitals are taller than its line box: without padding the canvas clips them
        })
        this.text = new PIXI.Text("Placed By:", style(0xffffff))
        this.text.anchor.set(0, 0.5)

        this.nameText = new PIXI.Text("", style(0xffffff))
        this.nameText.anchor.set(0, 0.5)

        this.text.y = -this.height / 2
        this.nameText.y = -this.height / 2

        this.text.resolution = 6
        this.nameText.resolution = 6
        this.addChild(this.text)
        this.addChild(this.nameText)

        this.scale.y *= -1

        this.visible = this.show
    }

    unHighlight() {
        if (this.show && settings.showTooltips.enabled) {
            selectedObject.set(null)
        }
        if (this.currentObject) {
            this.currentObject.getChildByName("highlight")?.destroy()
        }
    }

    update(on: ObjectNode) {
        const padding = 5

        const size = Math.min(Math.max(MIN_ZOOM - this.zoom, 6), 20)

        this.text.style.fontSize = size * 0.8
        this.nameText.style.fontSize = size

        if (this.currentObject != null)
            this.currentObject.getChildByName("highlight")?.destroy()
        this.currentObject = on
        const highlight = new PIXI.Graphics()
        highlight.visible =
            this.show &&
            !!settings.showObjectOutline.enabled &&
            settings.showTooltips.enabled

        if (this.show && settings.showTooltips.enabled) {
            selectedObject.set(on.getObjInfo())
        }
        highlight.name = "highlight"
        highlight.alpha = 0.5
        highlight
            .lineStyle(1 / this.currentObject.scale.y, 0x46f0fc, 1)
            .drawRect(
                -on.mainSprite().width / 2 - 2,
                -on.mainSprite().height / 2 - 2,
                on.mainSprite().width + 4,
                on.mainSprite().height + 4
            )
        this.currentObject.addChild(highlight)

        getPlacedUsername(on.name).then(async (username) => {
            // check for color
            let color = await getUsernameColors(username)
            const badge = await getUsernameBadge(username)

            this.nameText.text = username
            this.nameText.style.fill = color

            this.clear()

            // the badge sits before the name, centred on it
            this.badgeSp?.destroy()
            this.badgeSp = badgeSprite(badge, this.nameText.height * 0.9)
            if (this.badgeSp) this.addChild(this.badgeSp)

            const gap = 5
            const bw0 = this.badgeSp ? this.badgeSp.width + 3 : 0
            const w = this.text.width + gap + bw0 + this.nameText.width
            const h = Math.max(this.text.height, this.nameText.height) * 0.78 // the text boxes carry padding
            const px = 8,
                py = 5,
                r = 7
            this.text.x = 0
            if (this.badgeSp) {
                this.badgeSp.x = this.text.width + gap
                this.badgeSp.y = this.nameText.y
            }
            this.nameText.x = this.text.width + gap + bw0
            const left = -px,
                top = -h / 2 - py,
                bw = w + px * 2,
                bh = h + py * 2
            // white frame (with the pointer), blue-grey body, soft highlight on the top half
            this.beginFill(0x000000, 0.35)
            this.drawRoundedRect(left + 1, top + 3, bw + 4, bh + 4, r + 2)
            this.endFill()
            this.beginFill(0xffffff, 1)
            this.drawRoundedRect(left - 2, top - 2, bw + 4, bh + 4, r + 2)
            this.drawPolygon([w / 2 - 8, top - 1, w / 2 + 8, top - 1, w / 2, top - 10]) // pointer on top: the box sits under the object
            this.endFill()
            this.beginFill(0x505769, 1)
            this.drawRoundedRect(left, top, bw, bh, r)
            this.drawPolygon([w / 2 - 6, top + 1, w / 2 + 6, top + 1, w / 2, top - 7])
            this.endFill()
            this.beginFill(0xffffff, 0.12)
            this.drawRoundedRect(left + 2, top + 2, bw - 4, bh / 2 - 2, r - 2)
            this.endFill()

            this.x = on.x - w / 2
            this.y = on.y - ((on.mainSprite().height * Math.abs(on.scale.y)) / 2 + bh / 2 + 12)

            this.visible = this.show && settings.showTooltips.enabled
        })
    }
}

export class ObjectSelectionRect extends PIXI.Sprite {
    constructor(objNode: ObjectNode) {
        super(PIXI.Texture.WHITE)

        this.alpha = 0.2
        this.anchor.set(0.5)
        this.interactive = true
        this.scale.x =
            (objNode.mainSprite().texture.width * objNode.scale.x) / 16 / 4
        this.scale.y =
            (objNode.mainSprite().texture.height * objNode.scale.y) / 16 / 4
        this.rotation = objNode.rotation
    }
}

const BADGE_FILES = ["", "mod", "elder", "leaderboard", "rate"]
// the badge an admin gave a player, as a sprite as tall as the name text; null when there is none
function badgeSprite(badge: number, height: number): PIXI.Sprite | null {
    if (!badge || !BADGE_FILES[badge]) return null
    const sp = PIXI.Sprite.from(`/ui/badge/${BADGE_FILES[badge]}.png`)
    sp.anchor.set(0, 0.5)
    const fit = () => {
        const k = height / (sp.texture.height || 1)
        sp.scale.set(k)
    }
    if (sp.texture.baseTexture.valid) fit()
    else sp.texture.baseTexture.once("loaded", fit)
    return sp
}

const DLABEL_ANIM_TIME = 2000

export class DeleteObjectLabel extends PIXI.Graphics {
    text: PIXI.Text
    nameText: PIXI.Text
    public zoom: number = 1
    spawn_time: number = 0

    constructor(username: string, public spawnPos) {
        super()
        //console.log(username)

        this.init(username)
    }

    async init(username: string) {
        this.spawn_time = Date.now()

        let color = await getUsernameColors(username)
        const badge = await getUsernameBadge(username)

        this.text = new PIXI.Text("Deleted by ", {
            fontFamily: ["Cabin", "sans-serif"],
            fontSize: 10,
            fill: [0xffffff],
            align: "left",
            dropShadow: true,
            dropShadowColor: 0x000000,
            dropShadowBlur: 2,
            dropShadowDistance: 0,
        })

        this.text.anchor.set(0, 0.5)
        //this.text.transform.scale.set(0.8)

        this.nameText = new PIXI.Text(username, {
            fontFamily: ["Cabin", "sans-serif"],
            fontSize: 14,
            fill: color,
            align: "left",
            dropShadow: true,
            dropShadowColor: 0x000000,
            dropShadowBlur: 2,
            dropShadowDistance: 0,
        })

        this.nameText.anchor.set(0, 0.5)

        const badgeSp = badgeSprite(badge, this.nameText.height * 0.9)
        const bw0 = badgeSp ? badgeSp.width + 3 : 0
        const full_width = this.text.width + bw0 + this.nameText.width + 5

        this.text.x = -full_width / 2
        if (badgeSp) {
            badgeSp.x = this.text.width - full_width / 2
            this.addChild(badgeSp)
        }
        this.nameText.x = this.text.width + bw0 - full_width / 2
        this.x = this.spawnPos.x
        this.y = this.spawnPos.y

        this.text.resolution = 3
        this.nameText.resolution = 3
        this.addChild(this.text)
        this.addChild(this.nameText)

        this.scale.y *= -1
    }

    update() {
        this.visible = settings.showDeletion.enabled

        const d = (Date.now() - this.spawn_time) / DLABEL_ANIM_TIME
        //console.log(d)
        this.alpha = (1 - d) * 1.25 * (Math.log(d * 5) + 1) // the sput official easing function
        this.y = this.spawnPos.y + d ** 2 * 30

        if (d > 1) {
            return true
        }
        return false
    }
}
export function resetObjectColors(o: ObjectNode) {
    const obj = getObjSettings(o.obj.id)

    if (settings.showDanger.enabled) {
        if (!(obj.danger || obj.solid)) {
            o.mainSprite().alpha = o.mainColor.opacity * 0.1
            o.detailSprite().alpha = o.detailColor.opacity * 0.4
        } else {
            o.mainSprite().alpha = 1
            o.detailSprite().alpha = 1
            o.mainSprite().filters = [BRIGTHNESS_FILTER]
            o.detailSprite().filters = [BRIGTHNESS_FILTER]
        }
    } else {
        o.mainSprite().tint = parseInt(o.mainColor.hex, 16)
        o.detailSprite().tint = parseInt(o.detailColor.hex, 16)

        o.mainSprite().alpha = o.mainColor.opacity
        o.detailSprite().alpha = o.detailColor.opacity
        o.mainSprite().filters = []
        o.detailSprite().filters = []

        if (o.obj.mainColor.blending) {
            o.mainSprite().blendMode = PIXI.BLEND_MODES.ADD
        } else {
            o.mainSprite().blendMode = PIXI.BLEND_MODES.NORMAL
        }
        if (o.obj.detailColor.blending) {
            o.detailSprite().blendMode = PIXI.BLEND_MODES.ADD
        } else {
            o.detailSprite().blendMode = PIXI.BLEND_MODES.NORMAL
        }
    }
}

export async function getPlacedUsername(dbname: string) {
    if (userPlacedCache[dbname]) {
        return userPlacedCache[dbname]
    } else {
        const r = await api<{ username: string | null }>(
            `placed?key=${encodeURIComponent(dbname)}`
        )
        if (r.username) userPlacedCache[dbname] = r.username
        return r.username
    }
}
