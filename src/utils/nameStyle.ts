// Player name style: a plain colour, or an advanced gradient set by an admin.
//
// Stored (profiles.display_color) as ONE string, in either format:
//   - legacy:   "rrggbb"  or  "rrggbb rrggbb ..."  (several = vertical gradient)
//   - advanced: compact JSON  {"t":"linear","a":90,"x":50,"y":50,"s":0,"r":0,"l":100,"st":[["ff00ff",0],["00ffff",100]]}
//       t  = "linear" | "radial" | "conic"
//       a  = angle in degrees (linear direction / conic start)
//       x,y= centre in % (radial / conic)
//       s  = spin speed in degrees per second (signed, 0 = still; linear / conic only)
//       r  = 1 repeats the gradient, l = length of one repeat in %
//       st = colour stops [hex, position %] (1 - 8)
// The worker validates the same shape (validateNameStyle in worker/index.js).

export type GradType = "linear" | "radial" | "conic"
export type Stop = { c: string; p: number }
export type NameStyle = {
    t: GradType
    a: number
    x: number
    y: number
    s: number
    r: boolean
    l: number
    st: Stop[]
}

export const MAX_STOPS = 8

export const defaultStyle = (): NameStyle => ({
    t: "linear",
    a: 90,
    x: 50,
    y: 50,
    s: 0,
    r: false,
    l: 100,
    st: [
        { c: "fc3fe9", p: 0 },
        { c: "7a4dff", p: 100 },
    ],
})

const HEX = /^[0-9a-f]{6}$/
const num = (v: any, min: number, max: number, d: number) => {
    const n = Number(v)
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d
}

// raw string from the server -> style (null = default white name)
export function parseNameStyle(raw: string | null | undefined): NameStyle | null {
    const s = String(raw ?? "").trim().toLowerCase()
    if (!s) return null
    if (s[0] === "{") {
        try {
            const j = JSON.parse(s)
            const st: Stop[] = (Array.isArray(j.st) ? j.st : [])
                .slice(0, MAX_STOPS)
                .map((p: any) => ({ c: String(p?.[0] ?? ""), p: num(p?.[1], 0, 100, 0) }))
                .filter((p: Stop) => HEX.test(p.c))
            if (!st.length) return null
            const t: GradType = j.t === "radial" || j.t === "conic" ? j.t : "linear"
            return {
                t,
                a: num(j.a, -3600, 3600, 90),
                x: num(j.x, 0, 100, 50),
                y: num(j.y, 0, 100, 50),
                s: num(j.s, -720, 720, 0),
                r: !!j.r,
                l: num(j.l, 1, 400, 100),
                st,
            }
        } catch {
            return null
        }
    }
    const cols = s.split(/\s+/).filter((c) => HEX.test(c))
    if (!cols.length) return null
    if (cols.length === 1) return { ...defaultStyle(), st: [{ c: cols[0], p: 0 }] }
    // the old look: top -> bottom, stops spread from 20% to 80%
    return {
        ...defaultStyle(),
        a: 180,
        st: cols.map((c, i) => ({ c, p: 20 + (60 * i) / (cols.length - 1) })),
    }
}

// style -> the string that is sent to / stored by the server ("" = reset)
export function encodeNameStyle(st: NameStyle | null): string {
    if (!st || !st.st.length) return ""
    if (st.st.length === 1) return st.st[0].c
    return JSON.stringify({
        t: st.t,
        a: Math.round(st.a * 10) / 10,
        x: Math.round(st.x),
        y: Math.round(st.y),
        s: Math.round(st.s * 10) / 10,
        r: st.r ? 1 : 0,
        l: Math.round(st.l * 10) / 10,
        st: st.st.map((p) => [p.c, Math.round(p.p * 10) / 10]),
    })
}

export const isGradient = (st: NameStyle | null) => !!st && st.st.length > 1

// the stop colours as numbers (for outline contrast etc.)
export const styleColors = (st: NameStyle | null): number[] =>
    st ? st.st.map((p) => parseInt(p.c, 16)) : [0xffffff]

// CSS gradient string (without the spin variable handling when `still` is true)
export function gradientCss(st: NameStyle): string {
    const sorted = [...st.st].sort((a, b) => a.p - b.p)
    const k = st.r ? st.l / 100 : 1
    const stops = sorted.map((p) => `#${p.c} ${+(p.p * k).toFixed(2)}%`).join(", ")
    const rep = st.r ? "repeating-" : ""
    const spins = st.s !== 0 && st.t !== "radial"
    const ang = spins
        ? `calc(var(--na-base, ${st.a}deg) + var(--na-off, 0deg))`
        : `${st.a}deg`
    if (st.t === "radial") return `${rep}radial-gradient(circle at ${st.x}% ${st.y}%, ${stops})`
    if (st.t === "conic") return `${rep}conic-gradient(from ${ang} at ${st.x}% ${st.y}%, ${stops})`
    return `${rep}linear-gradient(${ang}, ${stops})`
}

// Inline style for a text element showing the name. Works for solid colours and gradients.
export function nameCss(st: NameStyle | null): string {
    if (!st) return "color:#fff;"
    if (st.st.length === 1) return `color:#${st.st[0].c};`
    let css =
        `background-image:${gradientCss(st)};` +
        "color:transparent;-webkit-text-fill-color:transparent;" +
        "background-clip:text;-webkit-background-clip:text;"
    if (st.s !== 0 && st.t !== "radial") {
        const secs = +(360 / Math.abs(st.s)).toFixed(3)
        css +=
            `--na-base:${st.a}deg;` +
            `animation:name_spin ${secs}s linear infinite${st.s < 0 ? " reverse" : ""};`
    }
    return css
}
