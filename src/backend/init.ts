// API layer for the Cloudflare Worker (replaces Firebase init)

// difference between the client clock and the server clock (ms): local = server + skew
export let skew = 0
export const syncClock = (serverTime: number) => {
    if (typeof serverTime === "number") skew = Date.now() - serverTime
}
export const serverToLocal = (t: number) => (t ? t + skew : 0)

// Background polling can fail for a long time (server / database down): print each distinct error once a minute,
// instead of one line per request, so the console stays readable.
const lastLogged = new Map<string, number>()
const suppressed = new Map<string, number>()
export function logOnce(key: string, ...args: unknown[]) {
	const now = Date.now()
	if (now - (lastLogged.get(key) ?? 0) < 60000) {
		suppressed.set(key, (suppressed.get(key) ?? 0) + 1)
		return
	}
	lastLogged.set(key, now)
	const n = suppressed.get(key) ?? 0
	suppressed.delete(key)
	console.error(...args, n ? `(+${n} more in the last minute)` : "")
}

export async function api<T = any>(path: string, body?: unknown): Promise<T> {
    const res = await fetch(`/api/${path}`, {
        method: body === undefined ? "GET" : "POST",
        headers: body === undefined ? undefined : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: "same-origin",
    })
    let data: any = null
    try {
        data = await res.json()
    } catch {}
    if (!res.ok) {
        // players only see the short message; the technical reason goes to the console as "[Login]: ..."
        const label = path.split(/[?/]/)[0]
        logOnce(
            "api:" + label,
            `[${label.charAt(0).toUpperCase()}${label.slice(1)}]: ${data?.detail || data?.error || `HTTP ${res.status}`}`
        )
        throw new Error(data?.error || `HTTP ${res.status}`)
    }
    return data as T
}

export const placeObject = (d: { text: string }) => api("place", d)
export const placeObjects = (d: { texts: string[] }) => api("place-batch", d)
export const deleteObject = (d: { objId: string; chunkId: string }) =>
    api("delete", d)
export const deleteObjects = (d: { items: { objId: string; chunkId: string }[] }) =>
    api("delete-batch", d)
export const updateObjects = (d: {
    items: { objId: string; chunkId: string; text: string }[]
}) => api("update-batch", d)
