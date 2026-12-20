// Run with LT_X11=1.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const UUID = 'lubuto@richardmwaba.github.io';
const wait = ms => new Promise(r => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => (r(), GLib.SOURCE_REMOVE)));

const find = () => global.get_window_actors().find(a => a.metaWindow.title === 'XClient');
const shadows = () => global.window_group.get_children().filter(a => a.name === 'lubuto-window-shadow').length;
const effects = actor => actor.get_effects().concat(actor.first_child?.get_effects() ?? []).map(e => e.constructor.name).join(',');

function report(label) {
    const actor = find();
    const ext = Main.extensionManager.lookup(UUID);
    console.log(`LT ${label}: window=${!!actor} type=${actor?.metaWindow.get_client_type()} effects=${actor ? effects(actor) : ''} shadows=${shadows()} lubuto state=${ext?.state} error=${ext?.error ?? ''}`);
}

export default class X11 extends Extension {
    enable() {
        this._run().catch(e => {
            console.log(`LT failed ${e}\n${e.stack}`);
            global.context.terminate();
        });
    }

    async _run() {
        Main.wm._shouldAnimateActor = () => true;
        await wait(3000);
        Main.overview.hide();

        // Mutter exports the Xwayland authority to the session, not to its
        // own environment.
        const runtime = GLib.getenv('XDG_RUNTIME_DIR');
        const start = () => {
            const launcher = new Gio.SubprocessLauncher({flags: Gio.SubprocessFlags.NONE});
            launcher.setenv('GDK_BACKEND', 'x11', true);
            return launcher.spawnv(['sh', '-c',
                `XAUTHORITY=$(ls -t ${runtime}/.mutter-Xwaylandauth.* | head -1) DISPLAY=:0 exec python3 ${this.path}/client.py`]);
        };
        let client = start();
        await wait(5000);
        report('mapped');

        client.send_signal(10);
        await wait(1500);
        report('withdrawn');
        client.send_signal(10);
        await wait(2000);
        report('mapped again');

        // The client exits while its minimise effect runs.
        find().metaWindow.minimize();
        await wait(120);
        client.force_exit();
        await wait(2000);
        report('exited during minimise');

        // The same during the map effect.
        client = start();
        await wait(1200);
        for (let i = 0; i < 20 && !find(); i++)
            await wait(100);
        await wait(60);
        client.force_exit();
        await wait(2000);
        report('exited during map');

        global.context.terminate();
    }

    disable() {}
}
