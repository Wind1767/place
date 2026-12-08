<script lang="ts">
	import RotateNotice from "./ui/RotateNotice.svelte"
    import Auth from "./auth/Auth.svelte"
    import Settings from "./settings/Settings.svelte"
    import Editor from "./editor/Editor.svelte"
    import Admin from "./admin/Admin.svelte"
    import UpdateLog from "./ui/UpdateLog.svelte"
    import Playtest from "./ui/Playtest.svelte"
    import LoadingScreen from "./ui/LoadingScreen.svelte"
    import NotificationHost from "./ui/NotificationHost.svelte"
    import FloatingText from "./ui/FloatingText.svelte"
    import { currentUserData } from "./backend/auth"
</script>

<Editor />
<div class="auth_settings">
    <Settings />
    <Auth loadedUserData={$currentUserData} />
</div>
<UpdateLog />
<Playtest />
<Admin />
<FloatingText />
<LoadingScreen />
<RotateNotice />
<NotificationHost />

<style>
    .auth_settings {
        width: 100%;
        height: 100vh;
        height: 100dvh;
        display: flex;
        justify-content: flex-end;
        position: absolute;
        top: 0;
        right: 0;
        pointer-events: none;
    }
</style>
