# frappe-dev: reference

Rare rules and older lessons. Generated from `kit/rules.json`; edit that file, not this one.

## Rules
- F09: Classify every app as OWN or VENDORED in `.claude/vendored.txt`.
- F11: When site-only changes exist, suggest an app for each, with the reason. Move nothing without approval, and never in bulk. Remove the database copy only after a tested move and a yes.
- F12: Before you change an older app without the `framith_` prefix, report its contents and the risk. Change it only with an approved plan, a backup and a trial on a site copy.
- F20: Make apps distributable: required_apps, a version branch, README, CHANGELOG, semver, and clean after_install and before_uninstall hooks.
- F24: Run the drift check (`node <kit>/driftcheck.mjs <site>`) before every production release and weekly on live customer sites.
- F25: Keep a generic app on a feature branch until every requirement ID in its approved spec is built and tested.

## Lessons
- FG01: Run deletes in bench console and call frappe.db.commit(). bench execute did not commit a frappe.client.delete.
- FG02: Drop the database column yourself after you delete a test Custom Field on a dev site. Frappe keeps the column.
- FG03: Name the controller class exactly as the DocType, without spaces and with acronyms as written (`SCException`). With a title-cased class, migrate deletes the DocType as an orphan.
- FG04: Guard engine-only fields with a higher permlevel or a validate check. Frappe does not enforce read-only fields on the server, so the REST API can change them.
- FG05: Read child-table values from the browser with frappe.client.get_value and `parent` set. frappe.db.get_value on a child DocType returns only the name.
- FG06: Set a custom new-record dialog in the listview `primary_action`. Frappe 16 resets the Add button after listview onload.
