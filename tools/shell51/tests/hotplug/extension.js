// Run with LT_MONITORS="1920x1080 1600x1000".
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

// Calls to mutter's own service must be asynchronous: a synchronous call
// from inside the shell waits on the main loop that has to answer it.
function displayConfig(method, params) {
    return new Promise((resolve, reject) => {
        Gio.DBus.session.call('org.gnome.Mutter.DisplayConfig', '/org/gnome/Mutter/DisplayConfig',
            'org.gnome.Mutter.DisplayConfig', method, params, null, Gio.DBusCallFlags.NONE, -1, null,
            (bus, result) => {
                try {
                    resolve(bus.call_finish(result).recursiveUnpack());
                } catch (e) {
                    reject(e);
                }
            });
    });
}

async function apply(connectors) {
    const [serial, monitors] = await displayConfig('GetCurrentState', null);
    const modes = new Map(monitors.map(([[connector], list]) => [connector, list[0][0]]));
    let x = 0;
    const logical = connectors.map((connector, index) => {
        const mode = modes.get(connector);
        const entry = [x, 0, 1.0, 0, index === 0, [[connector, mode, {}]]];
        x += Number(mode.split('x')[0]);
        return entry;
    });
    await displayConfig('ApplyMonitorsConfig',
        new GLib.Variant('(uua(iiduba(ssa{sv}))a{sv})', [serial, 1, logical, {}]));
}

function report(label) {
    const ext = Main.extensionManager.lookup(UUID);
    const dock = Main.uiGroup.get_children().find(a => a.name === 'lubuto-dock');
    const primary = Main.layoutManager.primaryMonitor;
    let dockText = 'none';
    if (dock) {
        const [x, y] = dock.get_transformed_position();
        const inside = x >= primary.x && x + dock.width <= primary.x + primary.width &&
            y >= primary.y && y + dock.height <= primary.y + primary.height;
        dockText = `${Math.round(x)},${Math.round(y)} ${Math.round(dock.width)}x${Math.round(dock.height)} insidePrimary=${inside}`;
    }
    const monitors = Main.layoutManager.monitors.map(m => `${m.x},${m.y} ${m.width}x${m.height}`).join(' | ');
    console.log(`LT ${label}: monitors=[${monitors}] primary=${primary.index} lubuto state=${ext?.state} error=${ext?.error ?? ''} dock=${dockText}`);
}

export default class Hotplug extends Extension {
    enable() {
        if (globalThis._ltHotplugStarted)
            return;
        globalThis._ltHotplugStarted = true;
        this._run().catch(e => {
            console.log(`LT failed ${e}\n${e.stack}`);
            global.context.terminate();
        });
    }

    async _run() {
        await wait(3000);
        Main.overview.hide();
        const launcher = new Gio.SubprocessLauncher({flags: Gio.SubprocessFlags.NONE});
        launcher.setenv('WAYLAND_DISPLAY', 'lubuto-test', true);
        launcher.setenv('GDK_BACKEND', 'wayland', true);
        const client = launcher.spawnv(['python3', `${this.path}/client.py`]);
        await wait(4000);
        const actor = global.get_window_actors().find(a => a.metaWindow.title === 'Client');
        const effects = () => actor.get_effects().concat(actor.first_child?.get_effects() ?? []).map(e => e.constructor.name).join(',');

        report('two monitors');
        await apply(['Meta-0']);
        await wait(2500);
        report('one monitor');
        console.log(`LT window effects ${effects()}`);

        await apply(['Meta-0', 'Meta-1']);
        await wait(2500);
        report('two monitors again');

        // The other monitor as primary.
        await apply(['Meta-1', 'Meta-0']);
        await wait(2500);
        report('primary swapped');
        console.log(`LT window effects ${effects()}`);

        // Lock with two monitors: one wallpaper widget per monitor.
        Main.sessionMode.pushMode('unlock-dialog');
        await wait(2000);
        // The container has no screen shield; a real session has one.
        const dialog = Main.screenShield?._dialog;
        const names = dialog ? descendants(dialog).map(a => a.name).filter(n => n?.startsWith('lubuto-shield')) : [];
        console.log(`LT locked: lubuto state=${Main.extensionManager.lookup(UUID)?.state} dialog=${dialog?.constructor.name} shield actors=${names.length} [${names.join(', ')}]`);
        Main.sessionMode.popMode('unlock-dialog');
        await wait(2000);
        report('unlocked');

        client.force_exit();
        await wait(500);
        global.context.terminate();
    }

    disable() {}
}
