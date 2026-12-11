<script lang="ts">
    import { toast } from "../ui/notify"

    import { toastErrorTheme, toastSuccessTheme } from "../const"
    import {
        type UserData,
        signOut,
        signIn,
        currentUserData,
    } from "../backend/auth"
    import { getUsernameStyle, getUsernameBadge } from "../backend/database"
    import UserBadge from "../ui/UserBadge.svelte"
    import { nameCss, styleColors } from "../utils/nameStyle"

    import GDText from "../ui/GDText.svelte"
    import GDButton from "../ui/GDButton.svelte"
    import Spinner from "../ui/Spinner.svelte"
    import GDPanel from "../ui/GDPanel.svelte"
    import "./auth.css"

    export let loadedUserData: UserData | null

    let loginPopupVisible = false
    let showLoader = false

    // focus the username field when the login window opens
    const focusOnMount = (node: HTMLElement) => node.focus()

    let usernameInput = ""
    let passwordInput = ""
    let successName: string | null = null // set after a successful login: opens the "Login Success" window

    // live input hints: the label turns into the rule while the typed text is too short
    $: userShort = usernameInput.trim().length > 0 && usernameInput.trim().length < 3
    $: passShort = passwordInput.length > 0 && passwordInput.length < 6

    $: if (loadedUserData != null) loginPopupVisible = false

    // The wrapper below is raised above the other panels while the popup is open. It must stay raised
    // until the popup's closing animation (gdPopOut, 110ms) is over, otherwise the popup drops behind
    // the other UI for a moment while it fades out.
    let raised = false
    let raiseTimer: any
    $: {
        clearTimeout(raiseTimer)
        if (loginPopupVisible) raised = true
        else raiseTimer = setTimeout(() => (raised = false), 200)
    }

    async function submit() {
        if (!usernameInput.trim() || !passwordInput || userShort || passShort) return
        showLoader = true
        try {
            const me = await signIn(usernameInput.trim(), passwordInput)
            passwordInput = ""
            successName = me?.username ?? usernameInput.trim()
            loginPopupVisible = false
        } catch (err) {
            console.error(err)
            toast.push(
                `Failed to login! (${err?.message ?? "unknown error"})`,
                toastErrorTheme
            )
        } finally {
            showLoader = false
        }
    }

    function complement(colors) {
        // returns "black" or "white"
        const rbg = colors.map((color) => [
            (color >> 16) & 255,
            (color >> 8) & 255,
            color & 255,
        ])
        let [r, g, b] = rbg.reduce(
            (acc, cur) => [acc[0] + cur[0], acc[1] + cur[1], acc[2] + cur[2]],
            [0, 0, 0]
        )
        r = r / rbg.length
        g = g / rbg.length
        b = b / rbg.length
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b

        return luma > 255 / 2
            ? `1px rgb(${(r / 2 / 255) ** 1.5 * 255}, ${
                  (g / 2 / 255) ** 1.5 * 255
              }, ${(b / 2 / 255) ** 1.5 * 255})`
            : "1px black"
    }
</script>

<svelte:window
    on:keydown={(e) => {
        if (e.key === "Escape" && loginPopupVisible && !showLoader) loginPopupVisible = false
    }}
/>

<div class="all" class:raised={raised || successName !== null}>
    {#if loadedUserData == null && !loginPopupVisible}
        <button
            class="corner_btn right wiggle_button invis_button"
            style="--col: 1"
            on:click={() => {
                loginPopupVisible = true
            }}
        >
            <img
                class="alert_glow"
                draggable="false"
                src="/ui/corner/profile_in.png"
                alt="sign in"
            />
        </button>
    {:else if !loginPopupVisible}
        <button
            class="corner_btn right invis_button wiggle_button"
            style="--col: 1"
            on:click={() => {
                if (confirm("Are you sure you want to sign out?")) {
                    signOut()
                        .then(() => {
                            toast.push(
                                "Successfully logged out!",
                                toastSuccessTheme
                            )
                        })
                        .catch((err) => {
                            console.error(err)
                            toast.push("Failed to log out!", toastErrorTheme)
                        })
                }
            }}
        >
            <img
                draggable="false"
                src="/ui/corner/profile_out.png"
                alt="sign out"
            />
        </button>
        {#await getUsernameStyle($currentUserData?.data?.username) then nameStyle}
            <div
                class="username_display pos_move"
                class:with_admin={!!$currentUserData?.data?.admin}
                style="{nameCss(nameStyle)}-webkit-text-stroke: {complement(
                    styleColors(nameStyle)
                )};"
            >
                <span class="name_badge">{#await getUsernameBadge($currentUserData?.data?.username) then badge}<UserBadge {badge} />{/await}{loadedUserData.data.username}</span>
            </div>
        {/await}
    {/if}

    {#if loginPopupVisible}
        <div class="login_popup_container">
            {#if showLoader}
                <div class="loading_container blur_bg">
                    <Spinner size={72} />
                </div>
            {/if}

            <!-- Geometry Dash style login popup: brown panel with a white frame -->
            <GDPanel variant="brown" width="min(720px, 100%)">
            <div class="gd_login">
                <form class="gd_login_form" on:submit|preventDefault={submit}>
                    <div class="gd_login_title">Login</div>

                    <div class="gd_login_label" class:warn={userShort}>{userShort ? "Too short. Minimum 3 characters" : "Username:"}</div>
                    <div class="gd_field">
                    <input
                        class="gd_input"
                        type="text"
                        maxlength="20"
                        autocomplete="username"
                        use:focusOnMount
                        bind:value={usernameInput}
                    />
                    {#if !usernameInput}<span class="gd_ph">Username</span>{/if}
                    </div>
                    <div class="gd_login_label" class:warn={passShort}>{passShort ? "Too short. Minimum 6 characters" : "Password:"}</div>
                    <div class="gd_field">
                    <input
                        class="gd_input"
                        type="password"
                        maxlength="40"
                        autocomplete="current-password"
                        bind:value={passwordInput}
                    />
                    {#if !passwordInput}<span class="gd_ph">Password</span>{/if}
                    </div>
                    <div class="gd_login_note">
                        Use your Geometry Dash account. The password is only sent to the Geometry Dash servers to check it, it is never stored.
                    </div>
                    <div class="gd_login_register">
                        Don't have an account?
                        <a href="https://boomlings.com/database/accounts/register.php" target="_blank" rel="noopener noreferrer">Create one</a>
                    </div>
                    <div class="gd_login_buttons">
                        <GDButton label="Cancel" color="green" on:click={() => (loginPopupVisible = false)} />
                        <GDButton label="Login" color="green" type="submit" disabled={showLoader} />
                    </div>
                </form>
            </div>
            </GDPanel>
        </div>
    {/if}

    {#if successName !== null}
        <!-- svelte-ignore a11y-click-events-have-key-events -->
        <div class="gd_success_back" on:click|self={() => (successName = null)}>
            <GDPanel variant="brown" width="min(440px, 92%)">
                <div class="gd_success">
                    <div class="gd_success_title">Login Success</div>
                    <div class="gd_success_text">
                        Thank you for your logging in.<br />
                        You have now linked your account:<br />
                        <span class="gd_success_name">{successName}</span>
                    </div>
                    <GDButton label="OK" color="green" on:click={() => (successName = null)} />
                </div>
            </GDPanel>
        </div>
    {/if}
</div>

<style>
    .all {
        /* always a full-screen layer: it used to switch between "absolute, 100% wide" (popup open) and a
           narrow flex item at the right edge (closed), so the popup slid to the right while closing */
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100vh;
        height: 100dvh;
        display: flex;
        justify-content: flex-end;
        align-items: flex-start;
        /* username / log out buttons: above the editor (<= 20) but BELOW the Settings and
           Admin panels (40+). The login popup raises it to 50 (.raised). */
        z-index: 30;
        pointer-events: none;
    }
    .all.raised {
        z-index: 50;
    }

    /* phone layout (same query as mobileScreenQuery in Editor.svelte): the username / log out
       area must sit BEHIND the editor UI (10-20), but stay above the canvas. The login popup
       still raises it to 50 (.raised). */
    @media (max-height: 600px), (orientation: portrait) {
        .all {
            z-index: 5;
        }
    }

    .all * {
        pointer-events: auto;
    }

    .back_button {
        position: absolute;
        top: 10px;
        left: 10px;
        width: 62px;
        height: 64px;
        color: white;
        border-radius: 8px;
        font-family: Cabin;
        font-size: 16px;
        cursor: pointer;
        transition: all 0.1s;
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 10; /* above the frame (its sidebars sit at z-index 1) */
    }

    .back_button > img {
        width: 100%;
        height: 100%;
        object-fit: contain;
    }

    .login_popup_container {
        position: relative;
        width: 100%;
        height: 100%;
        background-color: #0009;
        backdrop-filter: blur(32px);
        -webkit-backdrop-filter: blur(32px);
        display: flex;
        justify-content: center;
        align-items: center;
    }


    .login_popup {
        position: absolute;
        width: min(600px, 90%);
        height: min(800px, 90%);
        border-radius: 16px;
        display: flex;
        flex-direction: column;

        align-items: center;
        overflow-y: auto;
    }

    .email_password_login {
        display: flex;
        flex-direction: column;
        align-items: center;
        width: 100%;
        height: fit-content;
        justify-content: center;
    }

    .login_register {
        display: flex;
        flex-direction: row;
        align-items: center;
        margin-top: 0px;
        width: 100%;
        height: 100%;
        justify-content: center;
        margin: 10px;
        column-gap: 10px;
    }

    .email_password_login_button {
        width: 60%;
        border-radius: 8px;
        background-color: #0b0b0e;
        border: 2px solid #bbbbbb;
        color: white;
        font-family: Cabin;
        font-size: 16px;
        cursor: pointer;
        transition: all 0.1s;
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 15px;
        transition: 1s;
    }
    .email_password_login_button:hover {
        box-shadow: rgba(76, 255, 40, 0.185) 0px 0px 5px 5px;
        transition: 0.2s;
    }
    .email_password_input {
        border-radius: 8px;
        background-color: #00000000;
        border: 2px solid #bbbbbb;
        color: white;
        font-family: Helvetica, sans-serif;
        font-size: 16px;
        cursor: pointer;
        transition: all 0.1s;
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 15px;
        margin: 5px;
        width: 60%;
    }

    .login_popup_title {
        font-family: "Cabin", sans-serif;
        font-size: var(--font-large);
        color: white;
        margin-bottom: 32px;
        margin-top: 16px;
        text-align: center;
    }

    .email_password_header {
        font-family: "Cabin", sans-serif;
        font-size: var(--font-medium);
        color: rgba(255, 255, 255, 0.75);
        margin-bottom: 24px;
        margin-top: 24px;
        text-align: center;
    }

    .login_popup_text {
        font-family: "Cabin", sans-serif;
        font-size: 16px;
        width: 80%;
        color: rgba(255, 255, 255, 0.5);
        margin-bottom: 12px;
        text-align: center;
        float: top;
    }

    .login_popup_icons {
        width: 100%;
        height: fit-content;
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: center;
        padding: 8px;
        gap: 20px;
        margin-top: 5vh;
    }

    .login_method_button > * {
        width: 60px;
        height: 60px;
        object-fit: contain;
    }
    .login_method_button {
        background-color: transparent;
        border-radius: 8px;
        transition: all 0.1s;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        text-align: center;
        color: white;
        font-family: Cabin;
        font-size: 16px;
        gap: 16px;
        padding: 5px;
    }
    .login_method_button:enabled {
        cursor: pointer;
    }
    .login_method_button:enabled:hover {
        background-color: #fff2;
    }
    .login_method_button:disabled {
        opacity: 0.25;
    }

    .username_form {
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
        text-align: center;
        justify-content: center;
        align-items: center;
        font-family: Pusab;
        font-size: 32px;
        color: white;
        gap: 16px;
    }
    .username_input {
        width: 300px;
        height: 60px;
        outline: none;
        border: 2px solid white;
        background-color: #1113;
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border-radius: 8px;
        font-family: Pusab;
        font-size: 24px;
        color: white;
        text-align: center;
    }

    .pos_move {
        transition: padding-righ margin-right ease-in-out 0.3s;
    }

    /* the name sits right under the profile / settings buttons, never over the music button */
    .username_display {
        position: absolute;
        top: calc(2 * var(--u));
        height: calc(76 * var(--u));
        display: flex !important;
        align-items: center;
        justify-content: flex-end;
        right: calc(182 * var(--u));
        max-width: calc(100vw - var(--corner-gap) * 2);
        padding: 2px 4px;
        display: block;
        line-height: 1.1;
        font-family: Pusab;
        font-size: clamp(14px, calc(var(--font-medium) * 0.75), 24px);
        text-align: right;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        -webkit-filter: drop-shadow(1px 1px 3px rgba(0, 0, 0, 0.6));
        filter: drop-shadow(1px 1px 3px rgba(0, 0, 0, 0.6));
    }

    .username_display.with_admin { right: calc(269 * var(--u)); }

    .loading_container {
        font-family: Cabin;
        color: white;
        position: absolute;
        inset: 0; /* covers the whole screen, not just the small login panel */
        width: 100%;
        height: 100%;
        display: flex;
        justify-content: center;
        align-items: center;
        flex-direction: column;
        gap: 20px;
        z-index: 10;
        border-radius: 0;
        font-style: italic;
    }

    .loading {
        width: 50%;
    }

    .loading_icon {
        -webkit-mask-image: linear-gradient(
            90deg,
            #00000000 15%,
            #fff 50%,
            #00000000 80%
        );
        mask-image: linear-gradient(
            90deg,
            #00000000 15%,
            #fff 50%,
            #00000000 80%
        );
    }

    .blur_bg {
        background-color: #01010199;
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
    }

    .alert_glow {
        animation: scale 4s ease-in-out forwards infinite;
    }

    @keyframes scale {
        0% {
            transform: scale(1);
        }
        50% {
            transform: scale(1.07);
        }
        100% {
            transform: scale(1);
        }
    }

    /* ---------- GD login popup ---------- */
    .gd_login {
        --g: min(1dvh, 0.563vw); /* same unit as the GD panels, so portrait phones do not blow the text up */
        position: relative;
        padding: 0 8px 4px;
    }
    .gd_login_form {
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 6px;
        width: min(560px, 100%);
        margin: 0 auto;
    }
    .gd_login_title {
        text-align: center;
        font-family: Pusab, Cabin, sans-serif;
        font-size: max(20px, calc(4.72 * var(--g)));
        line-height: 1.3;
        padding-top: 0.12em;
        color: #fff;
        text-shadow: calc(-0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(-0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.3 * var(--g)) calc(0.4 * var(--g)) 0 rgba(0, 0, 0, 0.4);
        margin-bottom: 4px;
    }
    .gd_login_label {
        font-family: Pusab, Cabin, sans-serif;
        font-size: max(13px, calc(3.06 * var(--g)));
        line-height: 1.3;
        color: #fff;
        text-shadow: calc(-0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(-0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.3 * var(--g)) calc(0.4 * var(--g)) 0 rgba(0, 0, 0, 0.4);
        margin-top: 6px;
    }
    .gd_input {
        height: max(40px, calc(7.2 * var(--g)));
        line-height: 1.25; /* Pusab's capitals (0.644 em) are taller than its ascent (0.563 em): a normal line box clips their top */
        overflow: visible;
        border: 0;
        border-radius: 8px;
        background: #5b3220;
        color: #fff;
        text-align: center;
        font-family: Pusab, Cabin, sans-serif;
        font-size: max(17px, calc(3.89 * var(--g)));
        padding: 0.12em 12px 0;
        width: 100%;
        box-sizing: border-box;
        user-select: text;
    }
    .gd_input::placeholder {
        line-height: 1.25;
        text-overflow: clip;
        color: #6fa2ff;
        text-shadow: calc(-0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(-0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.3 * var(--g)) calc(0.4 * var(--g)) 0 rgba(0, 0, 0, 0.4);
        opacity: 1;
    }
    .gd_field {
        position: relative;
    }
    /* our own placeholder: the native one is clipped by the input's inner box, and Pusab's capitals are taller than its line box */
    .gd_ph {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
        font-family: Pusab, Cabin, sans-serif;
        font-size: max(17px, calc(3.89 * var(--g)));
        line-height: 1.5;
        padding-top: 0.12em;
        color: #6fa2ff;
        text-shadow: calc(-0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(-0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.3 * var(--g)) calc(0.4 * var(--g)) 0 rgba(0, 0, 0, 0.4);
    }
    .gd_login_label.warn {
        color: #ff6a5c;
    }
    .gd_success_back {
        --g: min(1dvh, 0.563vw);
        position: fixed;
        inset: 0;
        z-index: 60;
        display: flex;
        justify-content: center;
        align-items: center;
        background: rgba(0, 0, 0, 0.45);
    }
    .gd_success {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        padding: 0 8px 4px;
        text-align: center;
    }
    .gd_success_title {
        font-family: Pusab, Cabin, sans-serif;
        font-size: max(20px, calc(4.72 * var(--g)));
        line-height: 1.3;
        padding-top: 0.12em;
        color: #fff;
        text-shadow: calc(-0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(-0.2 * var(--g)) 0 #000, calc(-0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.2 * var(--g)) calc(0.2 * var(--g)) 0 #000, calc(0.3 * var(--g)) calc(0.4 * var(--g)) 0 rgba(0, 0, 0, 0.4);
    }
    .gd_success_text {
        font-family: Cabin, Helvetica, sans-serif;
        font-size: max(14px, calc(3 * var(--g)));
        line-height: 1.45;
        color: #fff;
    }
    .gd_success_name {
        color: #7dff3a;
        font-weight: bold;
        overflow-wrap: anywhere;
    }
    .gd_login_note {
        font-family: Cabin, Helvetica, sans-serif;
        font-size: max(8px, calc(1.94 * var(--g)));
        color: rgba(255, 255, 255, 0.8);
        text-align: center;
        margin: 8px 0 4px;
    }
    .gd_login_register {
        text-align: center;
        font-family: Cabin, Helvetica, sans-serif;
        font-size: max(9px, calc(2.2 * var(--g)));
        color: #fff;
    }
    .gd_login_register a {
        color: #6fa2ff;
        font-weight: bold;
        text-decoration: underline;
    }
    .gd_login_buttons {
        display: flex;
        justify-content: center;
        gap: 36px;
        margin-top: 10px;
    }
</style>
