# An X11 client that withdraws and maps its window on SIGUSR1.
import signal
import gi
gi.require_version('Gtk', '3.0')
from gi.repository import Gtk, GLib

w = Gtk.Window(title='XClient', default_width=700, default_height=450)
w.add(Gtk.Label(label='Lubuto 51 X11 client'))
w.connect('destroy', Gtk.main_quit)
w.show_all()

def toggle():
    if w.get_visible():
        w.hide()
    else:
        w.show_all()
    return GLib.SOURCE_CONTINUE

GLib.unix_signal_add(GLib.PRIORITY_DEFAULT, signal.SIGUSR1, toggle)
Gtk.main()
