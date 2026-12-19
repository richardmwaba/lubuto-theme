import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

function shot(name) {
    return new Promise(resolve => {
        const file = Gio.File.new_for_path(`/work/${name}.png`);
        const stream = file.replace(null, false, Gio.FileCreateFlags.NONE, null);
        new Shell.Screenshot().screenshot(false, stream, (o, res) => {
            try {
                o.screenshot_finish(res);
            } catch (e) {
                console.log(`LT shot ${name} failed ${e}`);
            }
            stream.close(null);
            console.log(`LT shot ${name}`);
            resolve();
        });
    });
}

const wait = ms => new Promise(r => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => (r(), GLib.SOURCE_REMOVE)));

export default class Visual extends Extension {
    enable() {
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
        const ext = Main.extensionManager.lookup('lubuto@richardmwaba.github.io');
        console.log(`LT lubuto state=${ext?.state} error=${ext?.error ?? ''}`);
        for (const actor of global.get_window_actors()) {
            const effects = actor.get_effects().concat(actor.first_child?.get_effects() ?? []);
            console.log(`LT window ${actor.metaWindow.title} effects=${effects.map(e => e.constructor.name).join(',')}`);
        }
        await shot('window');
        Main.panel.statusArea.quickSettings.menu.open();
        await wait(1500);
        await shot('menu');
        Main.panel.statusArea.quickSettings.menu.close();
        await wait(500);
        Main.overview.show();
        await wait(1500);
        await shot('overview');
        client.force_exit();
        await wait(300);
        global.context.terminate();
    }

    disable() {}
}
