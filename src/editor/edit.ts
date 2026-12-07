import type { GDObject } from "./object"

export const EDIT_BUTTONS = [
    {
        tabName: "Transform",
        buttons: [
            {
                image: "left",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.x -= 30
                },
                shortcut: {
                    key: "a",
                    shift: false,
                    alt: false,
                },
            },
            {
                image: "up",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.y += 30
                },
                shortcut: {
                    key: "w",
                    shift: false,
                    alt: false,
                },
            },
            {
                image: "right",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.x += 30
                },
                shortcut: {
                    key: "d",
                    shift: false,
                    alt: false,
                },
            },
            {
                image: "down",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.y -= 30
                },
                shortcut: {
                    key: "s",
                    shift: false,
                    alt: false,
                },
            },
            {
                image: "left_small",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.x -= 2
                },
                shortcut: {
                    key: "a",
                    shift: true,
                    alt: false,
                },
            },
            {
                image: "up_small",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.y += 2
                },
                shortcut: {
                    key: "w",
                    shift: true,
                    alt: false,
                },
            },
            {
                image: "right_small",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.x += 2
                },
                shortcut: {
                    key: "d",
                    shift: true,
                    alt: false,
                },
            },
            {
                image: "down_small",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.y -= 2
                },
                shortcut: {
                    key: "s",
                    shift: true,
                    alt: false,
                },
            },
            {
                image: "left_big",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.x -= 30 * 5
                },
                shortcut: {
                    key: "a",
                    shift: false,
                    alt: true,
                },
            },
            {
                image: "up_big",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.y += 30 * 5
                },
                shortcut: {
                    key: "w",
                    shift: false,
                    alt: true,
                },
            },
            {
                image: "right_big",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.x += 30 * 5
                },
                shortcut: {
                    key: "d",
                    shift: false,
                    alt: true,
                },
            },
            {
                image: "down_big",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.y -= 30 * 5
                },
                shortcut: {
                    key: "s",
                    shift: false,
                    alt: true,
                },
            },
            {
                image: "flip_horiz",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.transform(0, true, false, true)
                },
                shortcut: {
                    key: "q",
                    shift: false,
                    alt: true,
                },
            },
            {
                image: "flip_vert",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.transform(0, false, true, true)
                },
                shortcut: {
                    key: "e",
                    shift: false,
                    alt: true,
                },
            },
            {
                image: "ccw",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.transform(-90, false, false, true)
                },
                shortcut: {
                    key: "q",
                    shift: false,
                    alt: false,
                },
            },
            {
                image: "cw",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.transform(90, false, false, true)
                },
                shortcut: {
                    key: "e",
                    shift: false,
                    alt: false,
                },
            },
            {
                image: "ccw_5",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.transform(-5, false, false, false)
                },
                shortcut: {
                    key: "q",
                    shift: true,
                    alt: false,
                },
            },
            {
                image: "cw_5",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.transform(5, false, false, false)
                },
                shortcut: {
                    key: "e",
                    shift: true,
                    alt: false,
                },
            },
            {
                image: "scale_up",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.scale += 0.1
                },
                shortcut: {
                    key: "e",
                    shift: true,
                    alt: true,
                },
            },
            {
                image: "scale_down",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.scale -= 0.1
                },
                shortcut: {
                    key: "q",
                    shift: true,
                    alt: true,
                },
            },
            {
                image: "left_small",
                scale: 0.5,
                cb: (obj: GDObject) => {
                    obj.x -= 0.5
                },
                shortcut: {
                    key: "a",
                    shift: true,
                    alt: true,
                },
            },
            {
                image: "up_small",
                scale: 0.5,
                cb: (obj: GDObject) => {
                    obj.y += 0.5
                },
                shortcut: {
                    key: "w",
                    shift: true,
                    alt: true,
                },
            },
            {
                image: "right_small",
                scale: 0.5,
                cb: (obj: GDObject) => {
                    obj.x += 0.5
                },
                shortcut: {
                    key: "d",
                    shift: true,
                    alt: true,
                },
            },
            {
                image: "down_small",
                scale: 0.5,
                cb: (obj: GDObject) => {
                    obj.y -= 0.5
                },
                shortcut: {
                    key: "s",
                    shift: true,
                    alt: true,
                },
            },
        ],
    },
    {
        tabName: "Layers",
        buttons: [
            {
                image: "z_plus",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.zOrder += 1
                },
                shortcut: {
                    key: "z",
                    shift: false,
                    alt: false,
                },
            },
            {
                image: "z_plus",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.zLayer = Math.min(3, (obj.zLayer || 0) + 1)
                },
                shortcut: {
                    key: "l",
                    shift: false,
                    alt: false,
                },
            },
            {
                image: "z_minus",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.zLayer = Math.max(-3, (obj.zLayer || 0) - 1)
                },
                shortcut: {
                    key: "l",
                    shift: true,
                    alt: false,
                },
            },
            {
                image: "z_minus",
                scale: 1.0,
                cb: (obj: GDObject) => {
                    obj.zOrder -= 1
                },
                shortcut: {
                    key: "z",
                    shift: true,
                    alt: false,
                },
            },
            // {
            //     image: "ccw",
            //     scale: 1.0,
            // },
            // {
            //     image: "cw",
            //     scale: 1.0,
            // },
        ],
    },
    {
        tabName: "Colors",
        buttons: [],
    },
    {
        tabName: "Triggers",
        buttons: [
            {
                image: "z_plus",
                scale: 1.0,
                title: "Next option (M): Start Pos gamemode, colour target, toggle on/off, move direction",
                enabled: (o: GDObject) => [31, 899, 1049, 901, 1007, 1006, 1268].includes(o.id),
                cb: (obj: GDObject) => {
                    if (obj.id === 31) obj.startMode = (obj.startMode + 1) % 6 // next gamemode
                    else if (obj.id === 899) obj.startMode = (obj.startMode + 1) % 2 // colour trigger: background / ground
                    else if (obj.id === 1049) obj.startSpeed = obj.startSpeed ? 0 : 1 // toggle trigger: hide / show
                    else if (obj.id === 1007) obj.startSpeed = Math.floor(obj.startSpeed / 11) * 11 + ((obj.startSpeed % 11) + 1) % 11 // alpha trigger: target opacity 0..1
                    else if (obj.id === 901) obj.startSpeed = Math.floor(obj.startSpeed / 4) * 4 + ((obj.startSpeed % 4) + 1) % 4 // move: up / down / left / right
                    else if (obj.id === 1006) obj.startSpeed = Math.floor(obj.startSpeed / 10) * 10 + ((obj.startSpeed % 10) + 1) % 10 // pulse: next colour
                    else if (obj.id === 1268) obj.startSpeed = (obj.startSpeed + 1) % 10 // spawn: delay
                },
                shortcut: { key: "m", shift: false, alt: false },
            },
            {
                image: "z_minus",
                scale: 1.0,
                title: "Next setting (Shift+M): Start Pos speed, colour fade time, move distance and time",
                enabled: (o: GDObject) => [31, 899, 901, 1007, 1006].includes(o.id),
                cb: (obj: GDObject) => {
                    if (obj.id === 31) obj.startSpeed = (obj.startSpeed + 1) % 5 // next speed
                    else if (obj.id === 899) obj.startSpeed = (obj.startSpeed + 1) % 10 // colour trigger: fade time
                    else if (obj.id === 1007) obj.startSpeed = (obj.startSpeed + 11) % 55 // alpha trigger: fade time
                    else if (obj.id === 901) obj.startSpeed = (obj.startSpeed + 4) % 100 // move: distance, then time
                    else if (obj.id === 1006) obj.startSpeed = (obj.startSpeed + 10) % 100 // pulse: fade-out time
                },
                shortcut: { key: "m", shift: true, alt: false },
            },
            {
                image: "z_plus",
                scale: 1.0,
                title: "Group + (G): the group this object belongs to (0 = none)",
                enabled: (_o: GDObject) => true,
                cb: (obj: GDObject) => {
                    obj.group = (obj.group + 1) % 1000
                },
                shortcut: { key: "g", shift: false, alt: false },
            },
            {
                image: "z_minus",
                scale: 1.0,
                title: "Group - (Shift+G)",
                enabled: (_o: GDObject) => true,
                cb: (obj: GDObject) => {
                    obj.group = (obj.group + 999) % 1000
                },
                shortcut: { key: "g", shift: true, alt: false },
            },
            {
                image: "z_plus",
                scale: 1.0,
                title: "Target group + (T): the group a move / toggle / alpha / pulse / spawn trigger controls",
                enabled: (o: GDObject) => [901, 1049, 1007, 1006, 1268].includes(o.id),
                cb: (obj: GDObject) => {
                    obj.startMode = (obj.startMode + 1) % 1000
                },
                shortcut: { key: "t", shift: false, alt: false },
            },
            {
                image: "z_minus",
                scale: 1.0,
                title: "Target group - (Shift+T)",
                enabled: (o: GDObject) => [901, 1049, 1007, 1006, 1268].includes(o.id),
                cb: (obj: GDObject) => {
                    obj.startMode = (obj.startMode + 999) % 1000
                },
                shortcut: { key: "t", shift: true, alt: false },
            },
        ],
    },
]

// The Transform tab exactly like the Web Dashers editor's Edit tab (level-editor.js, _buildObjectGrid): 12 buttons per page
// (6 x 2, round green button + icon), move arrows by 3 / 60 / 300 / 1 / 30 units, flips, 90 and 45 degree rotations.
// Our own scale buttons come last. The keyboard shortcuts stay on EDIT_BUTTONS above.
export type WdEditItem = {
    icon: string
    angle: number
    scale: number
    flipX: boolean
    title: string
    needsFreeRotation?: boolean // 45 degrees: not allowed for solid blocks
    cb: (obj: GDObject) => void
}
const wdIcon = (n: string) => `/gd/editor/wd/${n}.png`
const wdMoves: [number, string, number][] = [
    [3, "edit_upBtn_001", 1],
    [60, "edit_upBtn2_001", 1],
    [300, "edit_upBtn3_001", 1],
    [1, "edit_upBtn_001", 0.7],
    [30, "edit_upBtn5_001", 1],
]
export const WD_EDIT_ITEMS: WdEditItem[] = [
    ...wdMoves.flatMap(([d, icon, scale]) =>
        // up, down, left, right (the same order and angles as Web Dashers)
        (
            [
                ["up", 0, 0, d],
                ["down", 180, 0, -d],
                ["left", 270, -d, 0],
                ["right", 90, d, 0],
            ] as [string, number, number, number][]
        ).map(([name, angle, dx, dy]) => ({
            icon: wdIcon(icon),
            angle,
            scale,
            flipX: false,
            title: `Move ${name} ${d}`,
            cb: (obj: GDObject) => {
                obj.x += dx
                obj.y += dy
            },
        }))
    ),
    { icon: wdIcon("edit_flipYBtn_001"), angle: 90, scale: 0.8, flipX: false, title: "Flip horizontally", cb: (o) => o.transform(0, true, false, true) },
    { icon: wdIcon("edit_flipXBtn_001"), angle: 90, scale: 0.8, flipX: false, title: "Flip vertically", cb: (o) => o.transform(0, false, true, true) },
    { icon: wdIcon("edit_ccwBtn_001"), angle: 0, scale: 0.8, flipX: true, title: "Rotate 90° clockwise", cb: (o) => o.transform(90, false, false, true) },
    { icon: wdIcon("edit_ccwBtn_001"), angle: 0, scale: 0.8, flipX: false, title: "Rotate 90° counter-clockwise", cb: (o) => o.transform(-90, false, false, true) },
    { icon: wdIcon("edit_rotate45rBtn_001"), angle: 0, scale: 0.85, flipX: false, title: "Rotate 45° clockwise", needsFreeRotation: true, cb: (o) => o.transform(45, false, false, false) },
    { icon: wdIcon("edit_rotate45lBtn_001"), angle: 0, scale: 0.85, flipX: false, title: "Rotate 45° counter-clockwise", needsFreeRotation: true, cb: (o) => o.transform(-45, false, false, false) },
    { icon: "/gd/editor/edit/scale_up.png", angle: 0, scale: 0.5, flipX: false, title: "Scale up", cb: (o) => (o.scale += 0.1) },
    { icon: "/gd/editor/edit/scale_down.png", angle: 0, scale: 0.5, flipX: false, title: "Scale down", cb: (o) => (o.scale -= 0.1) },
]

export const PALETTE = [
    "ff0000",
    "ff7f00",
    "ffbf00",
    "ffff00",
    "aaff00",
    "00ff00",
    "00ffa9",
    "00ffff",
    "00a9ff",
    "0000ff",
    "7f00ff",
    "ff00ff",
    "ff007f",
    "7f0000",
    "7f3f00",
    "7f5f00",
    "7f7f00",
    "557f00",
    "007f00",
    "007f54",
    "007f7f",
    "00547f",
    "00007f",
    "3f007f",
    "7f007f",
    "7f003f",
    "ff7f7f",
    "ffbf7f",
    "ffdf7f",
    "ffff7f",
    "d4ff7f",
    "7fff7f",
    "7fffd4",
    "7fffff",
    "7fd4ff",
    "7f7fff",
    "bf7fff",
    "ff7fff",
    "ff7fbf",
    "7f3f3f",
    "7f5f3f",
    "7f6f3f",
    "7f7f3f",
    "6a7f3f",
    "3f7f3f",
    "3f7f6a",
    "3f7f7f",
    "3f6a7f",
    "3f3f7f",
    "5f3f7f",
    "7f3f7f",
    "7f3f5f",

    "ffffff",
    "a8a8a8",
    "545454",
    "000000",
]
