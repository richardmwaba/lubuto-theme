import gi
gi.require_version('Gtk', '4.0')
from gi.repository import Gtk, GLib
app = Gtk.Application(application_id='org.lubuto.Client')
def act(a):
    w = Gtk.ApplicationWindow(application=a, title='Client', default_width=700, default_height=450)
    w.set_child(Gtk.Label(label='Lubuto 51 client'))
    w.present()
app.connect('activate', act)
app.run(None)
