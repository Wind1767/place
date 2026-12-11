<script lang="ts">
    import { toast } from "../ui/notify"
    import { api } from "../backend/init"
    import { currentUserData } from "../backend/auth"
    import {
        editorState,
        streamLink,
        refreshState,
        adminSettings,
        levelSize,
        globalMessage,
    } from "../backend/state"
    import { toastErrorTheme, toastSuccessTheme } from "../const"
    import GDCheckbox from "../ui/GDCheckbox.svelte"
    import GDText from "../ui/GDText.svelte"
    import GDButton from "../ui/GDButton.svelte"
    import UserBadge from "../ui/UserBadge.svelte"
    import { getUsernameBadge, forgetUserLook } from "../backend/database"
    import GDPanel from "../ui/GDPanel.svelte"
    import { exportLevel } from "../editor/exportGmd"
    import { levelStringFromFile, parseLevelString } from "../editor/importLevel"
    import objectList from "../objects.json"
    import {
        MAX_STOPS,
        defaultStyle,
        encodeNameStyle,
        nameCss,
        parseNameStyle,
        type NameStyle,
    } from "../utils/nameStyle"

    let open = false

    // the panel is split into tabs so it is not one very long list
    const TABS = [
        { id: "general", label: "General" },
        { id: "broadcast", label: "Message & Sync" },
        { id: "players", label: "Players" },
        { id: "colour", label: "Name colour" },
    ]
    let tab = "general"

    // --- general settings (always loaded from the server when the panel opens) ---
    let placeTimer = ""
    let deleteTimer = ""
    let chunkLimit = ""
    let editingEnabled = true
    let stream = ""
    let levelWidth = ""
    let levelHeight = ""

    // --- per-user tools + global message (drafts, kept across page refreshes) ---
    let target = ""
    // name colour / gradient being edited (see src/utils/nameStyle.ts)
    let style: NameStyle = defaultStyle()
    let userPlaceTimer = ""
    let userDeleteTimer = ""
    let messageText = ""

    const DRAFT_KEY = "gdplace_admin_draft"
    try {
        const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}")
        target = d.target ?? ""
        style = parseNameStyle(d.color) ?? defaultStyle()
        userPlaceTimer = d.userPlaceTimer ?? ""
        userDeleteTimer = d.userDeleteTimer ?? ""
        messageText = d.messageText ?? ""
    } catch {}
    function saveDraft(...v: string[]) {
        try {
            localStorage.setItem(
                DRAFT_KEY,
                JSON.stringify({
                    target: v[0],
                    color: v[1],
                    userPlaceTimer: v[2],
                    userDeleteTimer: v[3],
                    messageText: v[4],
                })
            )
        } catch {}
    }
    $: colorRaw = encodeNameStyle(style)
    $: saveDraft(
        String(target ?? ""),
        String(colorRaw ?? ""),
        String(userPlaceTimer ?? ""),
        String(userDeleteTimer ?? ""),
        String(messageText ?? "")
    )

    function syncFromServer() {
        const s = $editorState
        if (!s) return
        placeTimer = String(s.placeTimer)
        deleteTimer = String(s.deleteTimer)
        editingEnabled = s.canEdit
        stream = $streamLink || ""
        levelWidth = $levelSize ? String($levelSize.width) : ""
        levelHeight = $levelSize ? String($levelSize.height) : ""
        chunkLimit =
            $adminSettings?.chunkObjectLimit != null
                ? String($adminSettings.chunkObjectLimit)
                : ""
    }

    async function openPanel() {
        open = true
        syncFromServer() // instant, from what the page already has
        await refreshState() // then the freshest values
        syncFromServer()
    }

    let exporting = false
    async function doExport(format: "gdlvl" | "gmd") {
        if (exporting) return
        exporting = true
        try {
            const n = await exportLevel(format)
            toast.push(`Exported ${n} objects to gdplace.${format}`, toastSuccessTheme)
        } catch (err) {
            toast.push(`Export failed! (${err?.message ?? "error"})`, toastErrorTheme)
        }
        exporting = false
    }

    // ---- level import (.gdlvl / .gmd) ----
    let importing = false
    let importProgress = ""
    let replaceLevel = false
    let importInput: HTMLInputElement
    const objectInfo = new Map<number, { tintable: boolean; solid: boolean }>(
        (objectList as any[]).map((o) => [o.id, { tintable: !!o.tintable, solid: !!o.solid }])
    )

    async function doImport(e: Event) {
        const input = e.currentTarget as HTMLInputElement
        const file = input.files?.[0]
        input.value = ""
        if (!file || importing) return
        importing = true
        try {
            if (file.size > 40_000_000) throw new Error("File is too big")
            const level = await levelStringFromFile(await file.text())
            const { texts, unknown, total } = parseLevelString(level, objectInfo)
            if (!texts.length) throw new Error(`No usable objects (${total} read, ${unknown} unknown)`)
            const warn = replaceLevel ? "\n\nThis REPLACES the whole current level. This cannot be undone." : ""
            if (!confirm(`Import ${texts.length} objects from ${file.name}?${unknown ? ` (${unknown} unknown objects are skipped)` : ""}${warn}`)) return
            let imported = 0
            let skipped = 0
            for (let i = 0; i < texts.length; i += 95) {
                importProgress = `${Math.min(i + 95, texts.length)} / ${texts.length}`
                const res = (await api("admin", {
                    action: "importLevel",
                    texts: texts.slice(i, i + 95),
                    clear: replaceLevel && i === 0,
                })) as { imported: number; skipped: number }
                imported += res.imported
                skipped += res.skipped
            }
            await api("admin", { action: "reloadAll" }) // everybody loads the new level
            toast.push(
                `Imported ${imported} objects${skipped + unknown ? `, skipped ${skipped + unknown} (unknown or outside the build area)` : ""}`,
                toastSuccessTheme
            )
        } catch (err: any) {
            toast.push(`Import failed! (${err?.message ?? "error"})`, toastErrorTheme)
        }
        importing = false
        importProgress = ""
    }

    // badges an admin can give: the number is what the server stores (0 = none)
    const BADGES = [
        { n: 0, label: "None" },
        { n: 1, label: "Moderator" },
        { n: 2, label: "Elder Mod" },
        { n: 3, label: "Leaderboard Mod" },
        { n: 4, label: "Rate Advisor" },
    ]
    let targetBadge = -1 // the typed player's current badge (-1 = unknown)
    let badgeFor = ""
    $: if (target.trim() !== badgeFor) {
        badgeFor = target.trim()
        targetBadge = -1
        if (badgeFor) {
            const who = badgeFor
            forgetUserLook(who)
            getUsernameBadge(who).then((n) => {
                if (who === badgeFor) targetBadge = n
            })
        }
    }
    async function giveBadge(bd: { n: number; label: string }) {
        await call({ action: "badge", username: target, badge: bd.n }, "")
        forgetUserLook(target.trim())
        targetBadge = await getUsernameBadge(target.trim())
    }

    async function call(body: any, okMsg: string) {
        // player actions need a name; dangerous ones ask first
        if ("username" in body && !String(body.username ?? "").trim()) {
            toast.push("Type the GD username first", toastErrorTheme)
            return
        }
        if (
            (body.action === "ban" || body.action === "removeAdmin") &&
            !confirm(`${body.action === "ban" ? "Ban" : "Remove admin rights from"} ${body.username}?`)
        )
            return
        try {
            await api("admin", body)
            if (okMsg) toast.push(okMsg, toastSuccessTheme) // no popup when there is no message (the badge buttons)
            await refreshState()
        } catch (err) {
            toast.push(`Failed! (${err?.message ?? "error"})`, toastErrorTheme)
        }
    }

    // Every setting is applied to the server and to this page as soon as it is changed:
    // typing is debounced (600ms), toggles / Enter / leaving the field apply immediately.
    const timers: Record<string, any> = {}
    const positive = ["placeTimer", "deleteTimer", "chunkObjectLimit", "levelWidth", "levelHeight"]
    function apply(key: string, raw: any, immediate = false) {
        let value = raw == null ? "" : String(raw).trim()
        clearTimeout(timers[key])

        // A stream URL is saved as soon as it is a complete link (after a short pause in typing), or
        // when the field is left / Enter is pressed. A half typed link is never sent (no 400 flood) and
        // shows no error until the field is left.
        if (key === "streamLink" && value !== "") {
            try {
                const parsed = new URL(value)
                if (
                    !["https:", "http:"].includes(parsed.protocol) ||
                    !parsed.hostname ||
                    parsed.username ||
                    parsed.password ||
                    value.length > 300
                ) throw new Error("Use a valid http:// or https:// link (max 300 characters)")
                value = parsed.toString()
            } catch (err) {
                if (!immediate) return // still typing
                toast.push(
                    err?.message?.startsWith("Use a valid")
                        ? err.message
                        : "Enter a complete link beginning with https:// or http://",
                    toastErrorTheme
                )
                return
            }
        }
        if (positive.includes(key) && value !== "" && !(+value >= 0)) return
        const run = async () => {
            try {
                await api("admin", { action: "set", key, value })
                await refreshState()
                toast.push("Saved", toastSuccessTheme)
            } catch (err) {
                toast.push(`Failed! (${err?.message ?? "error"})`, toastErrorTheme)
            }
        }
        if (immediate) run()
        else timers[key] = setTimeout(run, key === "streamLink" ? 900 : 600)
    }

    // ---------- name colour / gradient editor ----------
    const PRESETS: { name: string; st: NameStyle }[] = [
        { name: "Rainbow", st: { ...defaultStyle(), t: "linear", a: 90, st: [["ff3b3b", 0], ["ffd93b", 20], ["4dff6a", 40], ["3bd9ff", 60], ["6a4dff", 80], ["ff3bd9", 100]].map(([c, p]) => ({ c: c as string, p: p as number })) } },
        { name: "Sunset", st: { ...defaultStyle(), a: 90, st: [{ c: "ff5f6d", p: 0 }, { c: "ffc371", p: 100 }] } },
        { name: "Ocean", st: { ...defaultStyle(), a: 135, st: [{ c: "00c6ff", p: 0 }, { c: "0072ff", p: 100 }] } },
        { name: "Gold", st: { ...defaultStyle(), a: 180, st: [{ c: "fff27a", p: 0 }, { c: "ffb300", p: 100 }] } },
        { name: "Spin", st: { ...defaultStyle(), t: "conic", a: 0, s: 90, st: [{ c: "ff3bd9", p: 0 }, { c: "3bd9ff", p: 50 }, { c: "ff3bd9", p: 100 }] } },
        { name: "Stripes", st: { ...defaultStyle(), a: 45, r: true, l: 20, st: [{ c: "ffffff", p: 0 }, { c: "ff4d6d", p: 100 }] } },
    ]
    const applyPreset = (p: { st: NameStyle }) => (style = { ...p.st, st: p.st.st.map((x) => ({ ...x })) })
    const clamp = (v: any, min: number, max: number) => Math.min(max, Math.max(min, Number.isFinite(+v) ? +v : min))
    function addStop() {
        if (style.st.length >= MAX_STOPS) return
        const last = style.st[style.st.length - 1]
        style.st = [...style.st, { c: last.c, p: Math.min(100, last.p + 10) }]
    }
    function removeStop(i: number) {
        if (style.st.length > 1) style.st = style.st.filter((_, k) => k !== i)
    }
    const reverseStops = () =>
        (style.st = style.st.map((x) => ({ c: x.c, p: 100 - x.p })).reverse())
    const evenStops = () => {
        const n = style.st.length
        style.st = style.st.map((x, i) => ({ c: x.c, p: n === 1 ? 0 : Math.round((i * 1000) / (n - 1)) / 10 }))
    }
    function setHex(i: number, v: string) {
        const h = v.trim().replace(/^#/, "").toLowerCase()
        if (/^[0-9a-f]{6}$/.test(h)) {
            style.st[i].c = h
            style = style
        }
    }
    async function loadCurrent() {
        if (!target.trim()) {
            toast.push("Type the GD username first", toastErrorTheme)
            return
        }
        try {
            const r = await api<{ color: string | null }>(`color?u=${encodeURIComponent(target.trim())}`)
            style = parseNameStyle(r.color) ?? defaultStyle()
            toast.push(r.color ? "Loaded the current colour" : "This player has no colour yet", toastSuccessTheme)
        } catch (err) {
            toast.push(`Failed! (${err?.message ?? "error"})`, toastErrorTheme)
        }
    }

    async function sendMessage() {
        if (!messageText.trim()) {
            toast.push("Write a message first", toastErrorTheme)
            return
        }
        await call({ action: "broadcast", text: messageText }, "Message sent to everyone")
    }
</script>

<svelte:window
    on:keydown={(e) => {
        if (e.key === "Escape") open = false
    }}
/>

{#if $currentUserData?.data?.admin}
    <div class="all">
        <button
            class="corner_btn right admin_button invis_button wiggle_button"
            style="--col: 2"
            aria-label="Admin panel"
            on:click={openPanel}
        >
            <img draggable="false" src="/ui/corner/admin.png" alt="" />
        </button>

        {#if open}
            <!-- svelte-ignore a11y-click-events-have-key-events -->
            <div class="overlay" on:click|self={() => (open = false)}>
                <GDPanel variant="blue" fit={true} width="min(760px, 100%)">
                    <div class="admin_panel">
                        <div class="gd_tabs" role="tablist">
                            {#each TABS as t}
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={tab === t.id}
                                    class="gd_tabbtn"
                                    class:active={tab === t.id}
                                    on:click={() => (tab = t.id)}>{t.label}</button
                                >
                            {/each}
                        </div>

                        {#if tab === "general"}
                        <div class="section">
                            <GDText font="gold" text="Settings" size={28} />
                        </div>

                        <label class="field">
                            <GDText font="chat" text="Place timer (seconds)" size={22} />
                            <input
                                class="gd_input"
                                type="number"
                                min="1"
                                bind:value={placeTimer}
                                on:input={(e) => apply("placeTimer", e.currentTarget.value)}
                                on:change={(e) => apply("placeTimer", e.currentTarget.value, true)}
                            />
                            <span class="field_hint">Seconds a player waits between two placements. Players with a personal timer ignore this.</span>
                        </label>
                        <label class="field">
                            <GDText font="chat" text="Delete timer (seconds)" size={22} />
                            <input
                                class="gd_input"
                                type="number"
                                min="1"
                                bind:value={deleteTimer}
                                on:input={(e) => apply("deleteTimer", e.currentTarget.value)}
                                on:change={(e) => apply("deleteTimer", e.currentTarget.value, true)}
                            />
                            <span class="field_hint">Seconds a player waits between two deletions.</span>
                        </label>
                        <label class="field">
                            <GDText
                                font="chat"
                                text="Object limit per chunk (empty = default)"
                                size={22}
                            />
                            <input
                                class="gd_input"
                                type="number"
                                min="1"
                                bind:value={chunkLimit}
                                on:input={(e) => apply("chunkObjectLimit", e.currentTarget.value)}
                                on:change={(e) => apply("chunkObjectLimit", e.currentTarget.value, true)}
                            />
                            <span class="field_hint">Most objects one 20x20 block area can hold. Leave empty to use the default.</span>
                        </label>
                        <div class="section">
                            <GDText font="gold" text="Build area" size={28} />
                        </div>
                        <label class="field">
                            <GDText font="chat" text="Width (grid cells)" size={22} />
                            <input
                                class="gd_input"
                                type="number"
                                min="10"
                                max="20000"
                                bind:value={levelWidth}
                                on:change={(e) => apply("levelWidth", e.currentTarget.value, true)}
                            />
                        </label>
                        <label class="field">
                            <GDText font="chat" text="Height (grid cells)" size={22} />
                            <input
                                class="gd_input"
                                type="number"
                                min="10"
                                max="2000"
                                bind:value={levelHeight}
                                on:change={(e) => apply("levelHeight", e.currentTarget.value, true)}
                            />
                            <span class="field_hint">Applied when you leave the field. Everyone's page reloads to use the new size. Objects outside a smaller area are kept but cannot be placed.</span>
                        </label>

                        <label class="field">
                            <GDText font="chat" text="Stream link" size={22} />
                            <input
                                class="gd_input"
                                type="url"
                                maxlength="300"
                                inputmode="url"
                                autocomplete="url"
                                placeholder="https://example.com/stream"
                                bind:value={stream}
                                on:input={(e) => apply("streamLink", e.currentTarget.value)}
                                on:change={(e) => apply("streamLink", e.currentTarget.value, true)}
                            />
                            <span class="field_hint">Saved automatically once it is a complete http:// or https:// link. Leave empty to remove it. It shows at the top of the editor for everyone.</span>
                        </label>
                        <div class="btns">
                            <GDButton
                                label="Save link"
                                color="green"
                                textSize={22}
                                on:click={() => apply("streamLink", stream, true)}
                            />
                            <GDButton
                                label="Remove link"
                                color="red"
                                textSize={22}
                                on:click={() => {
                                    stream = ""
                                    apply("streamLink", "", true)
                                }}
                            />
                        </div>
                        <div class="check">
                            <GDCheckbox
                                label="Editing enabled"
                                checked={editingEnabled}
                                on:toggle={(e) => {
                                    editingEnabled = e.detail
                                    apply("canEdit", e.detail ? "1" : "0", true)
                                }}
                            />
                        </div>

                        {/if}

                        {#if tab === "broadcast"}
                        <div class="section">
                            <GDText font="gold" text="Sync" size={28} />
                        </div>
                        <div class="btns">
                            <GDButton
                                label="Reload everyone's page"
                                color="red"
                                width={320}
                                textSize={22}
                                on:click={() => {
                                    if (
                                        confirm(
                                            "Reload the page for everyone online? Their current progress (position, selected object, menu) is kept."
                                        )
                                    )
                                        call({ action: "reloadAll" }, "Reload sent to everyone")
                                }}
                            />
                        </div>
                        <div class="btns">
                            <GDButton
                                color="green"
                                label={exporting ? "Exporting..." : "Export .gdlvl"}
                                disabled={exporting}
                                textSize={22}
                                on:click={() => doExport("gdlvl")}
                            />
                            <GDButton
                                color="green"
                                label={exporting ? "Exporting..." : "Export .gmd"}
                                disabled={exporting}
                                textSize={22}
                                on:click={() => doExport("gmd")}
                            />
                        </div>
                        <div class="btns">
                            <GDButton
                                color="purple"
                                label={importing ? `Importing ${importProgress}` : "Import .gdlvl / .gmd"}
                                disabled={importing}
                                textSize={22}
                                on:click={() => importInput.click()}
                            />
                            <input
                                bind:this={importInput}
                                type="file"
                                accept=".gdlvl,.gmd,.txt"
                                style="display:none"
                                on:change={doImport}
                            />
                        </div>
                        <div class="btns">
                            <GDCheckbox
                                label="Replace the current level"
                                checked={replaceLevel}
                                on:toggle={(e) => (replaceLevel = e.detail)}
                            />
                        </div>
                        <div class="field">
                            <span class="field_hint">Use this after an update so everyone gets the latest version. Each player keeps their camera position, selected object and menu.</span>
                        </div>

                        <div class="section">
                            <GDText font="gold" text="Global message" size={28} />
                        </div>

                        <label class="field">
                            <GDText
                                font="chat"
                                text="Message shown to everyone (max 300 characters)"
                                size={22}
                                maxWidth={460}
                            />
                            <textarea
                                class="gd_input gd_textarea"
                                rows="4"
                                maxlength="300"
                                placeholder="Type a message..."
                                bind:value={messageText}
                            />
                        </label>
                        {#if $globalMessage}
                            <div class="field">
                                <GDText
                                    font="chat"
                                    text={`Active now: ${$globalMessage.text}`}
                                    size={18}
                                    color="#9fe870"
                                />
                            </div>
                        {/if}
                        <div class="btns">
                            <GDButton
                                label="Send message"
                                color="green"
                                width={230}
                                textSize={24}
                                on:click={sendMessage}
                            />
                            <GDButton
                                label="Clear message"
                                color="red"
                                width={230}
                                textSize={22}
                                on:click={() =>
                                    call({ action: "clearBroadcast" }, "Message cleared")}
                            />
                        </div>

                        {/if}

                        {#if tab === "players" || tab === "colour"}
                        <div class="section">
                            <GDText font="gold" text="Player" size={28} />
                        </div>

                        <label class="field">
                            <GDText
                                font="chat"
                                text="GD username (must have logged in once)"
                                size={22}
                            />
                            <input
                                class="gd_input"
                                type="text"
                                bind:value={target}
                            />
                        </label>
                        {/if}

                        {#if tab === "players"}
                        <div class="btns">
                            <GDButton
                                label="Ban"
                                color="red"
                                width={180}
                                textSize={24}
                                on:click={() =>
                                    call({ action: "ban", username: target }, "Banned")}
                            />
                            <GDButton
                                label="Unban"
                                color="green"
                                width={180}
                                textSize={24}
                                on:click={() =>
                                    call({ action: "unban", username: target }, "Unbanned")}
                            />
                            <GDButton
                                label="Make admin"
                                color="green"
                                width={180}
                                textSize={24}
                                on:click={() =>
                                    call({ action: "makeAdmin", username: target }, "Admin added")}
                            />
                            <GDButton
                                label="Remove admin"
                                color="red"
                                width={180}
                                textSize={22}
                                on:click={() =>
                                    call({ action: "removeAdmin", username: target }, "Admin removed")}
                            />
                        </div>

                        <div class="field">
                            <GDText font="chat" text="Badge next to the name (the green one is the player's current badge)" size={22} />
                            <div class="badge_row">
                                {#each BADGES as bd}
                                    <button
                                        type="button"
                                        class="gd_tabbtn badge_btn"
                                        class:active={targetBadge === bd.n}
                                        aria-pressed={targetBadge === bd.n}
                                        on:click={() => giveBadge(bd)}
                                    >
                                        {#if bd.n}<UserBadge badge={bd.n} size={1.6} />{/if}{bd.label}
                                    </button>
                                {/each}
                            </div>
                        </div>

                        <label class="field">
                            <GDText
                                font="chat"
                                text="Personal place timer (empty = default, 0 = none)"
                                size={22}
                            />
                            <input
                                class="gd_input"
                                type="number"
                                min="0"
                                bind:value={userPlaceTimer}
                            />
                        </label>
                        <label class="field">
                            <GDText
                                font="chat"
                                text="Personal delete timer (empty = default)"
                                size={22}
                            />
                            <input
                                class="gd_input"
                                type="number"
                                min="1"
                                bind:value={userDeleteTimer}
                            />
                        </label>
                        <div class="btns">
                            <GDButton
                                label="Set timers"
                                color="green"
                                width={200}
                                textSize={24}
                                on:click={() =>
                                    call(
                                        {
                                            action: "userTimer",
                                            username: target,
                                            placeTimer: userPlaceTimer,
                                            deleteTimer: userDeleteTimer,
                                        },
                                        "Timers set"
                                    )}
                            />
                        </div>

                        {/if}

                        {#if tab === "colour"}
                        <div class="section">
                            <GDText font="gold" text="Name colour" size={28} />
                        </div>
                        <div class="preview_box">
                            <span class="preview_name" style={nameCss(style)}>{target.trim() || "Preview"}</span>
                        </div>

                        <div class="btns">
                            {#each PRESETS as p}
                                <GDButton label={p.name} color="purple" textSize={18} on:click={() => applyPreset(p)} />
                            {/each}
                        </div>

                        <div class="grad_grid">
                            <label class="field">
                                <GDText font="chat" text="Type" size={20} />
                                <select class="gd_input" bind:value={style.t}>
                                    <option value="linear">Linear</option>
                                    <option value="radial">Radial</option>
                                    <option value="conic">Conic (sweep)</option>
                                </select>
                            </label>

                            {#if style.t !== "radial"}
                                <label class="field">
                                    <GDText font="chat" text={`Rotation: ${Math.round(style.a)}°`} size={20} />
                                    <div class="row">
                                        <input class="range" type="range" min="0" max="360" step="1" bind:value={style.a} />
                                        <input class="gd_input num" type="number" step="1" bind:value={style.a} on:change={() => (style.a = clamp(style.a, -3600, 3600))} />
                                    </div>
                                    <div class="btns small">
                                        {#each [0, 45, 90, 135, 180, 225, 270, 315] as a}
                                            <button type="button" class="chip" class:on={Math.round(style.a) % 360 === a} on:click={() => (style.a = a)}>{a}°</button>
                                        {/each}
                                    </div>
                                </label>

                                <label class="field">
                                    <GDText font="chat" text={`Spin: ${style.s === 0 ? "off" : `${style.s}°/s`}`} size={20} />
                                    <div class="row">
                                        <input class="range" type="range" min="-360" max="360" step="5" bind:value={style.s} />
                                        <input class="gd_input num" type="number" step="5" bind:value={style.s} on:change={() => (style.s = clamp(style.s, -720, 720))} />
                                    </div>
                                    <span class="field_hint">Rotates the gradient all the time. Negative = the other way, 0 = still.</span>
                                </label>
                            {/if}

                            {#if style.t !== "linear"}
                                <label class="field">
                                    <GDText font="chat" text={`Centre X: ${Math.round(style.x)}%`} size={20} />
                                    <input class="range" type="range" min="0" max="100" step="1" bind:value={style.x} />
                                </label>
                                <label class="field">
                                    <GDText font="chat" text={`Centre Y: ${Math.round(style.y)}%`} size={20} />
                                    <input class="range" type="range" min="0" max="100" step="1" bind:value={style.y} />
                                </label>
                            {/if}

                            <div class="field">
                                <GDCheckbox
                                    label="Repeat the gradient"
                                    checked={style.r}
                                    on:toggle={(e) => (style.r = e.detail)}
                                />
                                {#if style.r}
                                    <GDText font="chat" text={`Length of one repeat: ${Math.round(style.l)}%`} size={20} />
                                    <input class="range" type="range" min="2" max="200" step="1" bind:value={style.l} />
                                {/if}
                            </div>
                        </div>

                        <div class="field">
                            <GDText font="chat" text={`Colours (${style.st.length}/${MAX_STOPS}). One colour = solid name.`} size={20} />
                            {#each style.st as stop, i}
                                <div class="stop_row">
                                    <input
                                        class="color_pick"
                                        type="color"
                                        value={`#${stop.c}`}
                                        on:input={(e) => setHex(i, e.currentTarget.value)}
                                    />
                                    <input
                                        class="gd_input hex"
                                        type="text"
                                        maxlength="7"
                                        value={stop.c}
                                        on:change={(e) => {
                                            setHex(i, e.currentTarget.value)
                                            e.currentTarget.value = style.st[i].c
                                        }}
                                    />
                                    {#if style.st.length > 1}
                                        <input class="range" type="range" min="0" max="100" step="0.5" bind:value={stop.p} />
                                        <input class="gd_input num" type="number" min="0" max="100" step="0.5" bind:value={stop.p} on:change={() => (stop.p = clamp(stop.p, 0, 100))} />
                                        <span class="pct">%</span>
                                    {/if}
                                    <button type="button" class="chip" disabled={style.st.length <= 1} aria-label="Remove colour" on:click={() => removeStop(i)}>✕</button>
                                </div>
                            {/each}
                        </div>
                        <div class="btns">
                            <GDButton label="Add colour" color="green" textSize={20} on:click={addStop} />
                            <GDButton label="Reverse" color="purple" textSize={20} on:click={reverseStops} />
                            <GDButton label="Space evenly" color="purple" textSize={20} on:click={evenStops} />
                        </div>

                        <div class="btns">
                            <GDButton
                                label="Set colour"
                                color="green"
                                textSize={24}
                                on:click={() =>
                                    call({ action: "color", username: target, color: colorRaw }, "Colour set")}
                            />
                            <GDButton label="Load current" color="purple" textSize={22} on:click={loadCurrent} />
                            <GDButton
                                label="Reset colour"
                                color="red"
                                textSize={22}
                                on:click={() =>
                                    call({ action: "color", username: target, color: "" }, "Colour reset")}
                            />
                        </div>

                        {/if}

                    </div>
                    <button slot="corner" class="gd_close invis_button wiggle_button" aria-label="Close" on:click={() => (open = false)}>
                        <img draggable="false" src="/ui/Close.png" alt="" />
                    </button>
                </GDPanel>
            </div>
        {/if}
    </div>
{/if}

<style>
    /* same layout rules as the Settings button/panel so the two match */
    .all {
        position: absolute;
        width: 100%;
        height: 100vh;
        height: 100dvh;
        pointer-events: none;
        /* no z-index here on purpose: the button and the panel overlay set their own, so the
           button can drop behind the editor UI on phones without dragging the panel with it */
    }
    .all * {
        pointer-events: auto;
    }

    /* position, size and image come from the shared .corner_btn rules (global.css) */
    /* phone layout (same query as mobileScreenQuery in Editor.svelte): sit BEHIND the editor UI
       (z-index 10-20) but above the canvas */
    @media (max-height: 600px), (orientation: portrait) {
        .admin_button {
            z-index: 5;
        }
    }

    .overlay {
        --ui-zoom: 0.75; /* like the Settings window: the content is a bit smaller than the frame's units */
        position: fixed;
        inset: 0;
        width: 100%;
        height: 100vh;
        height: 100dvh;
        box-sizing: border-box;
        overflow: hidden;
        z-index: 60;
        background: transparent;
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 36px 12px 12px; /* room above the window for the X on its corner */
    }
    .overlay :global(.gdpanel) {
        max-height: calc(100dvh - 56px);
    }
    @media (max-width: 640px) {
        /* phones: the frame spans the whole screen width, only the black area stretches */
        .overlay {
            padding: 20px;
        }
    }

    .gd_close {
        --g: min(1dvh, 0.563vw);
        position: absolute;
        top: calc(var(--bw, 24px) * -1 - 4.2 * var(--g));
        left: calc(var(--bw, 24px) * -1 - 4.2 * var(--g));
        width: calc(9.5 * var(--g));
        height: calc(9.8 * var(--g));
        z-index: 3;
        cursor: pointer;
    }
    .gd_close img {
        width: 100%;
        height: 100%;
        object-fit: contain;
    }
    .admin_panel {
        --g: min(1dvh, 0.563vw);
        position: relative;
        width: calc(120 * var(--g)); /* only as wide as its content, like the Settings window */
        max-width: 100%;
        margin: 0 auto;
        padding: 4px 10px 10px;
        box-sizing: border-box;
        /* rows of cards: short fields sit two per row on wide screens, everything else takes a full row */
        display: flex;
        flex-direction: row;
        flex-wrap: wrap;
        align-items: flex-start;
        justify-content: center;
        gap: 12px;
    }
    .admin_panel > * {
        flex: 1 1 100%;
        min-width: 0;
    }
    .title {
        padding-top: 4px;
        display: flex;
        justify-content: center;
    }
    /* section heading: gold title with a thin divider, like a GD menu header */
    .section {
        margin-top: 8px;
        padding-bottom: 6px;
        border-bottom: 2px solid rgba(255, 255, 255, 0.16);
    }
    .field {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 10px 12px;
        box-sizing: border-box;
        border-radius: 12px;
        background: rgba(0, 0, 0, 0.22);
        box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.07);
    }
    @media (min-width: 760px) {
        .admin_panel > .field:has(input.gd_input:not(.gd_textarea)),
        .admin_panel > .field:has(select.gd_input) {
            flex: 1 1 calc(50% - 6px);
            max-width: calc(50% - 6px);
        }
    }
    .check {
        width: 100%;
    }
    .btns {
        width: 100%;
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 6px 10px;
    }

    /* same look as the login inputs */
    .field_hint {
        display: block;
        color: #d7dfef;
        font: 12px/1.35 ChatFont, sans-serif;
        opacity: 0.78;
        padding-top: 3px;
    }
    .gd_input {
        min-width: 0;
        width: 100%;
        box-sizing: border-box;
        border-radius: 10px;
        background-color: #00000073;
        border: 2px solid #7d869f;
        color: white;
        font-family: ChatFont, "Helvetica Neue", Helvetica, sans-serif;
        font-size: 18px;
        padding: 10px 12px;
        outline: none;
        transition: border-color 0.12s, box-shadow 0.12s;
    }
    .gd_input:focus {
        border-color: #22dcdc;
        box-shadow: 0 0 0 3px rgba(34, 220, 220, 0.25);
    }
    .preview_box {
        width: 100%;
        box-sizing: border-box;
        padding: 14px 10px;
        border-radius: 8px;
        background: #000a;
        text-align: center;
    }
    .preview_name {
        display: inline-block;
        font-family: Pusab, Cabin, sans-serif;
        font-size: 36px;
        line-height: 1.2;
        padding: 0 4px;
        filter: drop-shadow(0 2px 3px #000a);
    }
    .grad_grid {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 10px;
    }
    .row,
    .stop_row {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
    }
    .stop_row {
        flex-wrap: wrap;
    }
    .range {
        flex: 1 1 120px;
        min-width: 80px;
        accent-color: #9fe870;
    }
    .gd_input.num {
        flex: 0 0 84px;
        width: 84px;
        padding: 6px 8px;
        font-size: 16px;
    }
    .gd_input.hex {
        flex: 0 0 96px;
        width: 96px;
        padding: 6px 8px;
        font-size: 16px;
        text-transform: lowercase;
    }
    .color_pick {
        flex: 0 0 44px;
        width: 44px;
        height: 36px;
        padding: 0;
        border: 2px solid #bbb;
        border-radius: 8px;
        background: transparent;
        cursor: pointer;
    }
    .pct {
        color: #d7dfef;
        font: 14px ChatFont, sans-serif;
    }
    .badge_row {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 6px;
    }
    .badge_btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
    }
    .btns.small {
        gap: 4px;
        justify-content: flex-start;
    }
    /* category buttons: the same 9-slice buttons as the Settings window */
    .gd_tabs {
        width: 100%;
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: calc(1.4 * var(--g));
        padding: calc(0.6 * var(--g)) 0 calc(0.8 * var(--g));
    }
    .gd_tabbtn {
        --bw: calc(2.4 * var(--g));
        padding: calc(0.3 * var(--g)) calc(1.2 * var(--g)) 0;
        min-height: calc(5.6 * var(--g));
        font-family: Pusab, Cabin, sans-serif;
        font-size: max(11px, calc(2.7 * var(--g)));
        line-height: 1.2;
        color: #fff;
        text-shadow: calc(-0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(-0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000;
        background: none;
        border: var(--bw) solid transparent;
        border-image: url(/ui/panel/GJ_button_05.png) 24 fill / var(--bw) stretch;
        cursor: pointer;
        transition: transform 0.45s cubic-bezier(0.3, 1.9, 0.5, 0.95);
    }
    .gd_tabbtn:active {
        transform: scale(1.12);
        transition: transform 0.1s ease-out;
    }
    .gd_tabbtn.active {
        border-image-source: url(/ui/panel/GJ_button_02.png);
    }
    .chip {
        min-width: 38px;
        padding: 4px 8px;
        border-radius: 8px;
        border: 2px solid #bbb;
        background: #00000066;
        color: white;
        font: 14px ChatFont, sans-serif;
        cursor: pointer;
    }
    .chip.on {
        border-color: #9fe870;
        background: #9fe87033;
    }
    .chip:not(.tab):active {
        transform: scale(0.95);
    }
    .chip:disabled {
        opacity: 0.35;
        cursor: default;
    }
    select.gd_input {
        cursor: pointer;
    }
    select.gd_input option {
        color: black;
    }
    .gd_textarea {
        resize: vertical;
        min-height: 90px;
        line-height: 1.3;
    }
    .gd_input::placeholder {
        color: #ffffff77;
    }
</style>
