# Builds, installs and removes the extension. The zip goes to dist/, never next to the sources (S31, S32).
UUID = drawing-mode-toggle@fyychs.org
SCHEMA = schemas/org.gnome.shell.extensions.drawing-mode-toggle.gschema.xml
DIST = dist
ZIP = $(DIST)/$(UUID).shell-extension.zip
PO_SOURCES = extension.js prefs.js $(wildcard drawing/*.js shortcut/*.js) $(SCHEMA)

.PHONY: all pack po install uninstall clean

# Running from a source checkout needs the compiled schema; the zip carries only the XML.
all: schemas/gschemas.compiled

schemas/gschemas.compiled: $(SCHEMA)
	glib-compile-schemas schemas

pack:
	mkdir -p $(DIST)
	gnome-extensions pack --force --out-dir=$(DIST) --extra-source=icons --extra-source=drawing --extra-source=shortcut --schema=$(SCHEMA) --podir=po .

# Brings po/de.po up to date with the strings in the code; the template is derived, so it stays in dist/ (S38).
po:
	mkdir -p $(DIST)
	xgettext --from-code=UTF-8 --keyword=_ --add-location=file --no-wrap --package-name="Drawing Mode Toggle" -o $(DIST)/drawing-mode-toggle.pot $(PO_SOURCES)
	msgmerge --update --no-fuzzy-matching --backup=none --no-wrap --add-location=file po/de.po $(DIST)/drawing-mode-toggle.pot

# Unpacks the zip into the user's extension folder. GNOME Shell on Wayland loads a new extension after the next login.
install: pack
	gnome-extensions install --force $(ZIP)

uninstall:
	gnome-extensions uninstall $(UUID)

clean:
	rm -rf $(DIST) schemas/gschemas.compiled
