import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const wait = ms => new Promise(r => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => (r(), GLib.SOURCE_REMOVE)));
const rect = a => {
    const [x, y] = a.get_transformed_position();
    const [w, h] = a.get_transformed_size();
    return [x, y, w, h].map(v => Math.round(v * 10) / 10).join(',');
};

function report(label, menu) {
    const pointer = menu._boxPointer ?? menu.actor;
    const backdrop = pointer.get_parent().get_children().find(a => a.name === 'lubuto-backdrop' &&
        a.get_next_sibling() === pointer);
    const all = pointer.get_parent().get_children().map(a => a.name || a.style_class || a.constructor.name);
    if (!backdrop)
        console.log(`LT ${label} siblings ${all.join(' | ')}`);
    console.log(`LT ${label} box=${rect(menu.box)} backdrop=${backdrop ? rect(backdrop) : 'none'} ` +
        `scale=${pointer.scale_x} visible=${backdrop?.visible} match=${backdrop ? rect(menu.box) === rect(backdrop) : false}`);
}

export default class PopGeo extends Extension {
    enable() {
        this._run().catch(e => {
            console.log(`LT failed ${e}\n${e.stack}`);
            global.context.terminate();
        });
    }

    async _run() {
        await wait(3000);
        Main.overview.hide();
        await wait(1000);
        console.log(`LT status ${Object.keys(Main.panel.statusArea).join(',')}`);
        for (const name of ['dateMenu', 'quickSettings']) {
            const menu = Main.panel.statusArea[name].menu;
            for (const round of [1, 2]) {
                menu.open();
                await wait(60);
                report(`${name} open${round} early`, menu);
                await wait(700);
                report(`${name} open${round} settled`, menu);
                menu.close();
                await wait(500);
            }
        }
        global.context.terminate();
    }

    disable() {}
}
