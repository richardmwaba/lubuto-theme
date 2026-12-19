import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const UUID = 'lubuto@richardmwaba.github.io';
const wait = ms => new Promise(r => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => (r(), GLib.SOURCE_REMOVE)));

function descendants(actor, out = []) {
    for (const child of actor.get_children()) {
        out.push(child);
        descendants(child, out);
    }
    return out;
}

export default class Session extends Extension {
    enable() {
        // The lock step disables and enables every extension, this one too.
        if (globalThis._ltSessionStarted)
            return;
        globalThis._ltSessionStarted = true;
        this._run().catch(e => {
            console.log(`LT failed ${e}\n${e.stack}`);
            global.context.terminate();
        });
    }

    async _run() {
        Main.wm._shouldAnimateActor = () => true;
        await wait(3000);
        Main.overview.hide();
        const launcher = new Gio.SubprocessLauncher({flags: Gio.SubprocessFlags.NONE});
        launcher.setenv('WAYLAND_DISPLAY', 'lubuto-test', true);
        launcher.setenv('GDK_BACKEND', 'wayland', true);
        const client = launcher.spawnv(['python3', `${this.path}/client.py`]);
        await wait(4000);

        const actor = global.get_window_actors().find(a => a.metaWindow.title === 'Client');
        const win = actor.metaWindow;

        // Shadow.
        const shadow = global.window_group.get_children().find(a => a.name?.startsWith('lubuto') && a !== actor);
        const named = global.window_group.get_children().map(a => a.name || a.constructor.name);
        console.log(`LT window group ${named.join(', ')}`);
        console.log(`LT shadow ${shadow?.name} effects=${shadow ? descendants(shadow).concat(shadow).flatMap(a => a.get_effects()).map(e => e.constructor.name).join(',') : ''}`);

        // Minimise to the dock.
        await wait(500);
        const [hasGeometry, rect] = win.get_icon_geometry();
        const dock = Main.uiGroup.get_children().find(a => a.name === 'lubuto-dock');
        const [dx, dy] = dock.get_transformed_position();
        console.log(`LT icon geometry ${hasGeometry} ${rect?.x},${rect?.y},${rect?.width},${rect?.height} dock at ${Math.round(dx)},${Math.round(dy)} ${dock.width}x${dock.height}`);
        win.minimize();
        await wait(700);
        console.log(`LT minimised=${win.minimized}`);
        win.unminimize();
        await wait(700);
        console.log(`LT restored minimised=${win.minimized} scale=${actor.scale_x} opacity=${actor.opacity}`);

        // Workspace switch.
        const manager = global.workspace_manager;
        console.log(`LT workspaces ${manager.get_n_workspaces()}`);
        manager.get_workspace_by_index(1).activate(global.get_current_time());
        await wait(80);
        const data = Main.wm._workspaceAnimation._switchData;
        let clones = 0;
        let shadows = 0;
        for (const monitor of data?.monitors ?? []) {
            for (const group of monitor._workspaceGroups) {
                for (const {clone} of group._windowRecords) {
                    clones++;
                    if (clone._lubutoShadow)
                        shadows++;
                }
            }
        }
        console.log(`LT switch in progress=${!!data} clones=${clones} shadows=${shadows}`);
        await wait(800);
        manager.get_workspace_by_index(0).activate(global.get_current_time());
        await wait(800);
        console.log(`LT switch done data=${Main.wm._workspaceAnimation._switchData}`);

        // Overview.
        Main.overview.show();
        await wait(1200);
        const previews = descendants(Main.layoutManager.overviewGroup).filter(a => a.constructor.name === 'WindowPreview');
        const overviewShadows = descendants(Main.layoutManager.overviewGroup).filter(a => a.name === 'lubuto-overview-shadow');
        console.log(`LT overview previews=${previews.length} shadows=${overviewShadows.length}`);
        Main.overview.hide();
        await wait(1000);

        // Lock and unlock.
        Main.sessionMode.pushMode('unlock-dialog');
        await wait(1500);
        console.log(`LT locked: lubuto state=${Main.extensionManager.lookup(UUID)?.state} dock=${!!Main.uiGroup.get_children().find(a => a.name === 'lubuto-dock')}`);
        Main.sessionMode.popMode('unlock-dialog');
        await wait(1500);
        const ext = Main.extensionManager.lookup(UUID);
        console.log(`LT unlocked: lubuto state=${ext?.state} error=${ext?.error ?? ''} dock=${!!Main.uiGroup.get_children().find(a => a.name === 'lubuto-dock')}`);
        console.log(`LT window effects after unlock ${actor.get_effects().concat(actor.first_child?.get_effects() ?? []).map(e => e.constructor.name).join(',')}`);

        client.force_exit();
        await wait(500);
        global.context.terminate();
    }

    disable() {}
}
