import gi
gi.require_version('Gtk', '4.0')
from gi.repository import Gtk
app = Gtk.Application(application_id='org.lubuto.Client')
def act(a):
    for n in (1, 2):
        w = Gtk.ApplicationWindow(application=a, title=f'Client {n}', default_width=500, default_height=320)
        w.set_child(Gtk.Label(label=f'window {n}'))
        w.present()
app.connect('activate', act)
app.run(None)
