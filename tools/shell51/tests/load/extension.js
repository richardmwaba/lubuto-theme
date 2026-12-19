import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

export default class LoadTest extends Extension {
    enable() {
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 6000, () => {
            const ext = Main.extensionManager.lookup('lubuto@richardmwaba.github.io');
            console.log(`LT lubuto state=${ext?.state} error=${ext?.error ?? ''}`);
            const names = Main.uiGroup.get_children().map(a => a.name || a.style_class || a.constructor.name);
            console.log(`LT uiGroup ${names.join(', ')}`);
            global.context.terminate();
            return GLib.SOURCE_REMOVE;
        });
    }

    disable() {}
}
