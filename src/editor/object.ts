import { vec } from "../utils/vector"
import objectList from "../objects.json"
import { PRELOAD_IMAGES } from "./app"

export class GdColor {
    constructor(
        public hex: string,
        public blending: boolean,
        public opacity: number
    ) {}
    toDatabaseString() {
        return `${this.hex};${this.blending ? 1 : 0};${this.opacity}`
    }
    static fromDatabaseString(str: string) {
        let [hex, blending, opacity] = str.split(";")

        return new GdColor(hex, blending == "1", parseFloat(opacity))
    }
    clone() {
        return new GdColor(this.hex, this.blending, this.opacity)
    }
}

const safeDecode = (t: string) => {
    try {
        return decodeURIComponent(t)
    } catch {
        return ""
    }
}

export class GDObject {
    constructor(
        public id: number,
        public x: number,
        public y: number,
        public rotation: number,
        public flip: boolean,
        public scale: number,
        public zOrder: number,
        public mainColor: GdColor,
        public detailColor: GdColor,
        public zLayer: number = 0, // GD z layer: -3 = B4 .. 0 = default (B1) .. 3 = T3
        public startMode: number = 0, // Start Pos only: 0 cube, 1 ship, 2 ball, 3 ufo, 4 robot, 5 spider
        public startSpeed: number = 0, // Start Pos only: 0 = 1x (default), 1 = 0.5x, 2 = 2x, 3 = 3x, 4 = 4x
        public group: number = 0, // group id 0-999 (0 = none); triggers (move 901, toggle 1049) use startMode as their target group
        public editorLayer: number = 0, // editor layer 0-5: the editor can show one layer at a time (it does nothing in the playtest)
        public text: string = "" // text object (914) only: up to 40 characters
    ) {}

    toDatabaseString() {
        return `${this.id};${this.x};${this.y};${Math.round(this.rotation)};${
            this.flip ? 1 : 0
        };${this.scale};${
            this.zOrder
        };${this.mainColor.toDatabaseString()};${this.detailColor.toDatabaseString()}${
            this.text
                ? `;${this.zLayer};${this.startMode};${this.startSpeed};${this.group};${this.editorLayer};${encodeURIComponent(this.text)}`
                : this.editorLayer
                ? `;${this.zLayer};${this.startMode};${this.startSpeed};${this.group};${this.editorLayer}`
                : this.group
                ? `;${this.zLayer};${this.startMode};${this.startSpeed};${this.group}`
                : this.startMode || this.startSpeed
                ? `;${this.zLayer};${this.startMode};${this.startSpeed}`
                : this.zLayer
                ? `;${this.zLayer}`
                : ""
        }`
    }

    clone() {
        return new GDObject(
            this.id,
            this.x,
            this.y,
            this.rotation,
            this.flip,
            this.scale,
            this.zOrder,
            this.mainColor.clone(),
            this.detailColor.clone(),
            this.zLayer,
            this.startMode,
            this.startSpeed,
            this.group,
            this.editorLayer,
            this.text
        )
    }

    static fromDatabaseString(s: string) {
        let [
            id,
            x,
            y,
            rotation,
            flip,
            scale,
            zOrder,
            mainColor,
            mainBlending,
            mainOpacity,
            detailColor,
            detailBlending,
            detailOpacity,
            zLayer,
            startMode,
            startSpeed,
            group,
            editorLayer,
            text,
        ] = s.split(";")
        //console.log(color)
        return new GDObject(
            // 🤣
            parseInt(id),
            parseFloat(x),
            parseFloat(y),
            parseInt(rotation),
            flip == "1",
            parseFloat(scale),
            parseInt(zOrder),
            new GdColor(
                mainColor,
                mainBlending == "1",
                parseFloat(mainOpacity)
            ),
            new GdColor(
                detailColor,
                detailBlending == "1",
                parseFloat(detailOpacity)
            ),
            zLayer === undefined ? 0 : parseInt(zLayer) || 0,
            parseInt(startMode) || 0,
            parseInt(startSpeed) || 0,
            parseInt(group) || 0,
            parseInt(editorLayer) || 0,
            text ? safeDecode(text) : ""
        )
    }

    settings() {
        return getObjSettings(this.id)
    }

    transform(
        angle: number,
        flipHoriz: boolean,
        flipVert: boolean,
        offset: boolean
    ) {
        const settings = this.settings()
        if (
            offset &&
            !(settings.flipWithoutOffset && (flipVert || flipHoriz))
        ) {
            let offVec = vec(settings.offset_x, settings.offset_y).rotated(
                -(this.rotation * Math.PI) / 180
            )
            this.x -= offVec.x
            this.y -= offVec.y
            offVec = offVec.rotated(-(angle * Math.PI) / 180)
            offVec.x *= flipHoriz ? -1 : 1
            offVec.y *= flipVert ? -1 : 1
            this.x += offVec.x
            this.y += offVec.y
        }
        this.rotation += angle
        if (flipHoriz) {
            this.flip = !this.flip
            this.rotation *= -1
        }
        if (flipVert) {
            this.flip = !this.flip
            this.rotation = 180 - this.rotation
        }
    }
}

export const OBJECT_SETTINGS: any = objectList // probably did this wrong but this breaks without .defualt

let idMapping = {}
for (let i in OBJECT_SETTINGS) {
    idMapping[OBJECT_SETTINGS[i].id] = i
}

export const getObjSettings = (id: number) =>
    (id && OBJECT_SETTINGS[idMapping[id]]) || {}
