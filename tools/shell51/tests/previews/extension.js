import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const wait = ms => new Promise(r => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => (r(), GLib.SOURCE_REMOVE)));
const rect = a => {
    const [x, y] = a.get_transformed_position();
    const [w, h] = a.get_transformed_size();
    return [x, y, w, h].map(v => Math.round(v * 10) / 10).join(',');
};
const now = () => GLib.get_monotonic_time();

function shot(name) {
    return new Promise(resolve => {
        const stream = Gio.File.new_for_path(`/work/${name}.png`).replace(null, false, Gio.FileCreateFlags.NONE, null);
        new Shell.Screenshot().screenshot(false, stream, (o, res) => {
            o.screenshot_finish(res);
            stream.close(null);
            resolve();
        });
    });
}

export default class Previews extends Extension {
    enable() {
        this._run().catch(e => {
            console.log(`LT failed ${e}\n${e.stack}`);
            global.context.terminate();
        });
    }

    async _key(keyval) {
        this._kbd.notify_keyval(now(), keyval, Clutter.KeyState.PRESSED);
        this._kbd.notify_keyval(now(), keyval, Clutter.KeyState.RELEASED);
        await wait(250);
    }

    _focusLabel() {
        const focus = global.stage.get_key_focus();
        return focus?.window ? `item ${focus.window.title}` : `${focus?.constructor.name}:${focus?.style_class ?? ''}`;
    }

    async _run() {
        await wait(3000);
        Main.overview.hide();
        const launcher = new Gio.SubprocessLauncher({flags: Gio.SubprocessFlags.NONE});
        launcher.setenv('WAYLAND_DISPLAY', 'lubuto-test', true);
        launcher.setenv('GDK_BACKEND', 'wayland', true);
        const client = launcher.spawnv(['python3', `${this.path}/client.py`]);
        await wait(4000);

        const seat = global.stage.context.get_backend().get_default_seat();
        this._kbd = seat.create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
        const pointer = seat.create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);

        const dock = Main.uiGroup.get_children().find(a => a.name === 'lubuto-dock');
        const dash = dock.get_children().find(a => a._box);
        const icons = dash._box.get_children().map(c => c.child).filter(c => c?.app);
        console.log(`LT icons ${icons.map(i => `${i.app.get_id()}:${i.app.get_n_windows()}`).join(' ')}`);
        const icon = icons.find(i => i.app.get_n_windows() === 2);
        if (!icon)
            throw new Error('no icon with two windows');
        console.log(`LT focus window before: ${global.display.focus_window?.title}`);

        const [ix, iy] = icon.get_transformed_position();
        const [iw, ih] = icon.get_transformed_size();
        pointer.notify_absolute_motion(now(), ix + iw / 2, iy + ih / 2);
        pointer.notify_absolute_motion(now(), ix + iw / 2, iy + ih / 2);
        await wait(400);
        icon.activate(Clutter.BUTTON_PRIMARY);
        await wait(900);
        const menu = icon._previews;
        console.log(`LT previews open=${menu?.isOpen} items=${menu?._getMenuItems().length}`);
        const bp = menu._boxPointer;
        const backdrop = bp.get_parent().get_children().find(a => a.name === 'lubuto-backdrop' && a.get_next_sibling() === bp);
        console.log(`LT previews box=${rect(menu.box)} backdrop=${backdrop ? rect(backdrop) : 'none'} match=${backdrop ? rect(menu.box) === rect(backdrop) : false}`);
        await shot('previews');
        console.log(`LT keyfocus initial ${this._focusLabel()}`);
        await this._key(Clutter.KEY_Right);
        console.log(`LT keyfocus after Right ${this._focusLabel()}`);
        await this._key(Clutter.KEY_Right);
        console.log(`LT keyfocus after Right ${this._focusLabel()}`);
        await this._key(Clutter.KEY_Left);
        console.log(`LT keyfocus after Left ${this._focusLabel()}`);
        await this._key(Clutter.KEY_Escape);
        await wait(400);
        console.log(`LT previews after Escape open=${menu.isOpen}`);

        // Second click closes.
        icon.activate(Clutter.BUTTON_PRIMARY);
        await wait(700);
        console.log(`LT previews reopened open=${menu.isOpen}`);
        icon.activate(Clutter.BUTTON_PRIMARY);
        await wait(700);
        console.log(`LT previews second click open=${menu.isOpen}`);

        // Enter on a focused item activates its window.
        icon.activate(Clutter.BUTTON_PRIMARY);
        await wait(700);
        await this._key(Clutter.KEY_Right);
        const target = this._focusLabel();
        await this._key(Clutter.KEY_Return);
        await wait(500);
        console.log(`LT Return on ${target}: open=${menu.isOpen} focus window=${global.display.focus_window?.title}`);

        // Wheel over the icon steps windows.
        for (const dir of [Clutter.ScrollDirection.DOWN, Clutter.ScrollDirection.DOWN, Clutter.ScrollDirection.UP]) {
            pointer.notify_discrete_scroll(now(), dir, Clutter.ScrollSource.WHEEL);
            await wait(500);
            console.log(`LT wheel ${dir === Clutter.ScrollDirection.DOWN ? 'down' : 'up'}: focus window=${global.display.focus_window?.title}`);
        }
        for (let i = 0; i < 3; i++) {
            pointer.notify_scroll_continuous(now(), 0, 12, Clutter.ScrollSource.FINGER, Clutter.ScrollFinishFlags.NONE);
            await wait(400);
            console.log(`LT touchpad dy=12: focus window=${global.display.focus_window?.title}`);
        }

        client.force_exit();
        await wait(500);
        global.context.terminate();
    }

    disable() {}
}
