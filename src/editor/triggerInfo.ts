// Plain-text descriptions of the "event" objects (Start Pos, End trigger and the triggers), used by the Timeline popup.
// The tables match the ones the playtest uses (playtestRun.ts).
import type { GDObject } from "./object"

export const TIMELINE_IDS = new Set([31, 3600, 899, 901, 1049, 1007, 1006, 1268])
const MODES = ["cube", "ship", "ball", "UFO", "robot", "spider"]
const SPEEDS = ["1x", "0.5x", "2x", "3x", "4x"]
const PULSE_NAMES = ["white", "red", "orange", "yellow", "green", "cyan", "blue", "purple", "magenta", "black"]
const PULSE_TIMES = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8]
const SPAWN_DELAYS = [0, 0.25, 0.5, 1, 2, 3, 4, 6, 8, 10]
const COLOUR_FADES = [0, 0.5, 1, 2, 3, 5, 8, 10, 15, 20]
const MOVE_DISTANCES = [30, 60, 150, 300, 600]
const MOVE_TIMES = [0.25, 0.5, 1, 2, 4]
const MOVE_DIRS = ["up", "down", "left", "right"]
const ALPHA_FADES = [0, 0.5, 1, 2, 4]

/** short title and details of an event object, e.g. ["Move trigger", "group 3, right 150 in 1s"] */
export function describeEvent(o: GDObject): [string, string] {
	const mode = o.startMode || 0
	const p = o.startSpeed || 0
	const grp = `group ${mode}`
	switch (o.id) {
		case 31:
			return ["Start Pos", `${MODES[mode] ?? "cube"}, ${SPEEDS[p] ?? "1x"}`]
		case 3600:
			return ["End trigger", "finishes the run"]
		case 899:
			return ["Colour trigger", `${mode ? "ground" : "background"} #${o.mainColor.hex} in ${COLOUR_FADES[p] ?? 0}s`]
		case 901:
			return ["Move trigger", `${grp}, ${MOVE_DIRS[p % 4]} ${MOVE_DISTANCES[Math.floor(p / 4) % 5]} in ${MOVE_TIMES[Math.floor(p / 20) % 5]}s`]
		case 1049:
			return ["Toggle trigger", `${grp} ${p ? "on" : "off"}`]
		case 1007:
			return ["Alpha trigger", `${grp} to ${((p % 11) / 10).toFixed(1)} in ${ALPHA_FADES[Math.floor(p / 11) % 5]}s`]
		case 1006:
			return ["Pulse trigger", `${grp}, ${PULSE_NAMES[p % 10]}, fades out in ${PULSE_TIMES[Math.floor(p / 10) % 10]}s`]
		case 1268:
			return ["Spawn trigger", `${grp} after ${SPAWN_DELAYS[p % 10]}s`]
	}
	return [`Object ${o.id}`, ""]
}
