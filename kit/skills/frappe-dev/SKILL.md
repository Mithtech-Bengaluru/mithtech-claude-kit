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
- More: 6 rare rules in `reference.md` in this skill folder (F09, F11, F12, F20, F24, F25). Read it when the task touches them.
<!-- kit-rules:frappe:end -->

## Gotchas (from lessons; maintain.mjs adds here)
<!-- kit-lessons:frappe:start -->
- FG07: Follow `amended_from` in submit hooks, or block amending system-made documents. Cancel-then-Amend gives the document a new name.
- FG08: Take the row lock first in the transaction, or read balances with locking reads. After a plain read, MariaDB keeps the old snapshot.
- FG09: Load the same app checkout for every bench call on a site. Clear the site cache after a call that did not. Redis caches the module map per site.
- FG10: Rename an app in this order: add the new package beside the old one, switch the dependents, rename each site, migrate, remove the old package. Rehearse it on a throwaway site with its own apps file.
- FG11: Read dict hooks per app in install order; Frappe merges them into lists of values. In hook tests, assert on the doctype keys and add a positive control.
- FG12: Fill the item-wise rates JSON for every item when a script sets a Bill of Entry IGST row to Actual. India Compliance rejects an empty JSON.
- FG13: Wrap the ERPNext test bootstrap to relax only the India Compliance checks it fails: zero-rate template, no HSN, non-GST state. Load test data once on the baseline site.
- FG14: Translate labels at request time only. A translation at module import freezes the first request's language in each worker.
- FG15: Put the nvm Node 24 folder first on PATH before get-app or build on a server. A non-interactive ssh shell picks the system Node.
- FG16: Patch shared dicts once in the main thread, around the worker threads. mock.patch.dict inside a thread leaks the patched value.
- More: 6 older lessons in `reference.md` in this skill folder (FG01, FG02, FG03, FG04, FG05, FG06). Read it when the task touches them.
<!-- kit-lessons:frappe:end -->
