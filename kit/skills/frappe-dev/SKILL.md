---
name: frappe-dev
description: Rules for Frappe, ERPNext, HRMS and India Compliance work, framith_ apps and benches. Use for any change in a Frappe app or site (DocTypes, Custom Fields, hooks, controllers, reports, print formats, fixtures, patches).
---

# frappe-dev

## Before building (G0, every size)
1. Grep the index, never DocType JSON: `rg -i '<term>' .claude/index/frappe.txt` (bench root or app repo). Missing or stale index: `node <kit>/index.mjs`.
2. Grep the catalogue: `rg -i '<term>' <kit>/../catalog/`.
3. Check the masters of rule F05 for the field or DocType. Then apply rule E01.
4. Run `node <kit>/dupcheck.mjs` before every commit (rule E01; the pre-commit hook also runs it).
5. Read the current Frappe docs for the feature with `node <kit>/scripts/frappe-docs.mjs search <term>` and `get <url>` (rule F27). Do this before you plan.

## Placement
Apply rules E03, F03, F19 and F12. The customer app name comes from the local config `customerApps`; else propose one.

## Site-only customisations
`node <kit>/driftcheck.mjs <site>` lists Custom Fields, Property Setters, Server/Client Scripts, Print Formats, Reports and Workspaces that live in no app, with a suggested app. Then apply rules F10, F11 and F13. Pattern: `<kit>/patterns/package-site-customisations.md`.

## Gate
- Targeted tests (rule E06): `bench --site <dev-site> run-tests --app <app> --module <module>`. Full gate: `bench --site <dev-site> run-tests --app <app>`.
- Backup (rule E28), then migrate (rule F22): `bench --site <site> backup`, then `bench --site <site> migrate`.
- Build (rule F23): `bench build --app <app>`.

## Rules
<!-- kit-rules:frappe:start -->
- F01: Name every Mithtech app `framith_<name>` (snake_case). Show users only the product name: `framith_tradedeal` shows "Trade Deal" in app_title, labels, page titles and the README.
- F03: Apply E03 with: only that customer's Custom Fields, Property Setters, print formats, workspaces, fixtures and small overrides go in the customer app `framith_<customer>`, which lists the generic apps in required_apps. Never put a customer check in generic code, and never fork a generic app per customer.
- F19: Keep each app's settings in one Single Settings DocType; hardcode nothing. Wrap user-facing strings in _(). Use naming series.
- F05: Apply E01 with these owners: Company, Customer, Supplier, Item, Item Group, UOM, Price List, Employee, Address, Contact, Account, Cost Center, Warehouse, tax templates, and the masters of HRMS, India Compliance and our framith_ apps. India Compliance has `gstin`; customer_wallet exists. Use Link fields, and fetch_from for read-only display.
- F06: Store no computed value unless a measured query is too slow. Then record why in the PR.
- F07: Extend before you create: Custom Fields, Property Setters, doc_events, override_doctype_class, hooks, standard reports, Print Designer, Workflows. Create a DocType only when nothing can be extended.
- F10: Make site-only changes (Custom Fields, Property Setters, Server and Client Scripts, Customize Form) freely while you work. Before production, package them in the owning app. Put fields in fixtures (F13) or install and patch code. Put server logic in controllers, hooks and API files, and client logic in doctype_js. Test the packaged changes on a fresh site.
- F13: Export Custom Fields and Property Setters as fixtures filtered by module. Blanket fixtures overwrite other apps.
- F14: Put data changes in idempotent patches listed in patches.txt.
- F15: Query with frappe.qb, or with get_all and explicit fields. Prefer db.get_value, bulk operations, idempotent frappe.enqueue jobs, frappe.cache and search_index on filtered fields. Never concatenate SQL, and never call get_doc inside a loop.
- F16: Apply B02 in every whitelisted method. Use ignore_permissions only with a comment that says why. Use roles and User Permissions, never hardcoded users. Respect company filters.
- F17: Never write GL or stock ledger entries by hand; use the ERPNext controllers. Respect submit, cancel and amend, accounting dimensions and fiscal years.
- F21: Apply E06 with FrappeTestCase tests for every DocType you touch.
- F22: Migrate only on dev and test sites, after a backup (E28). The guard enforces both.
- F23: Run `bench build --app <app>` only for the app you changed.
- F26: Reuse one demo or dev site. Create a new site only when the work conflicts with what is on it.
- F27: Before you plan or build on Frappe, ERPNext, HRMS or another Frappe app, read the current official docs for the feature. Never plan a Frappe feature from memory. Run `node <kit>/scripts/frappe-docs.mjs search <term>`: it lists same-name apps and core folders on the bench, then matching docs pages. Read only those pages with `get <url>`, once per session. Name the pages and the installed Frappe version in the plan. If core or an installed app has the feature or the same name, reuse it (rule E01) and say how ours differs. If docs.frappe.io is unreachable, use the bench source and say so.
- More: 6 rare rules in `reference.md` in this skill folder (F09, F11, F12, F20, F24, F25). Read it when the task touches them.
<!-- kit-rules:frappe:end -->

## Gotchas (from lessons; maintain.mjs adds here)
<!-- kit-lessons:frappe:start -->
- FG61: Set the site host name to the origin the browser uses and restart the serve process, which caches site config. Signed file links built from the site host name pointed at the wrong port behind the preview pane, so the browser sent no session cookie and images failed.
- FG62: Create custom fields after commit or in a patch/after_migrate, never inside a save. Custom Field creation in a doc's on_update runs DDL, which commits mid-transaction and leaks test rows into the shared site.
- FG63: Check pages read-only first, copy the system files, then start once read-only with force recovery, dump everything and reload. A torn redo log after the external drive drops mid-write stops InnoDB recovery even when every data page passes its checksum.
- FG64: Gate on a fresh copy of the prepared test site. Copy scripts must carry the encryption key. Rehearse setups on their own copy. Frappe tests on a site copy that holds setup-rehearsal data or lacks the encryption key give dozens of false failures.
- FG65: List each app's frontend compile step in its gate. Frappe asset compiling skips Vite frontends that lack a root script. After merging SPA work, compile the frontend and check the page date.
- FG66: Version Desk assets by content, and let captures wait until the network is idle. A Desk asset version tied only to the app version keeps edited CSS cached, so screenshots show old styles.
- FG67: Fetch assets.json with cache: no-cache (ETag revalidation) in any custom bundle loader. Frappe nginx serves /assets/assets.json with a one-year Cache-Control, so a client that fetches it gets stale bundle names after a deploy.
- FG68: Restore the symlink before the merge, re-link it after, and copy the private package folder over from the Mac. A tracked dependency-folder symlink to a Mac path blocks git merge on the server, and private registry packages cannot install there.
- FG69: Read dict hooks as one merged dict, unwrap list values, and test hook readers with the real Frappe loader over fake apps. Frappe merges dict-shaped app hooks into one dict and wraps each scalar value in a list. Tests that fake the hook reader hide this.
- FG70: Moved the fields into the fixture and ran the healthcheck locally before redeploying. Ship new Custom Fields in the app fixture and keep schema writes in installer modules, or a site healthcheck can fail after deploy.
- More: 60 older lessons in `reference.md` in this skill folder (FG01, FG02, FG03, FG04, FG05, FG06, FG07, FG08, FG09, FG10, FG11, FG12, FG13, FG14, FG15, FG16, FG17, FG18, FG19, FG20, FG21, FG22, FG23, FG24, FG25, FG26, FG27, FG28, FG29, FG30, FG31, FG32, FG33, FG34, FG35, FG36, FG37, FG38, FG39, FG40, FG41, FG42, FG43, FG44, FG45, FG46, FG47, FG48, FG49, FG50, FG51, FG52, FG53, FG54, FG55, FG56, FG57, FG58, FG59, FG60). Read it when the task touches them.
<!-- kit-lessons:frappe:end -->
