> v0.2.0 ~ "IAM in the window UI, with a role permission grid"

---
## New

**IAM in the window UI.**
- **Dock.** Dashboard, Users, Groups, Roles and Policies sit in IAM's dock flyout.
- **Tables.** Users, groups, roles and policies are windows with the console's shared table: the same columns, filters, row actions and buttons, with refresh in the window bar.
- **Sheets.** Creating and editing users, roles, groups and policies, inviting a user and viewing permissions open as sheets over their list. Cancel puts back unsaved edits.
- **A role in its own window.** Its permissions as a grid of resources by view, create, update, delete, export and other, grouped by module. What its policies grant shows as inherited, changed cells are marked, a changes bar discards or saves, and its policies sit beside it.
- The dashboard, its widgets and KPI tiles follow the console's light and dark themes.

---
## Fixed

- A role with no permissions of its own (one that grants through policies) says so and names its policies, instead of showing an empty table.
- Long role, policy, group and permission descriptions end in an ellipsis instead of pushing row actions out of the window; the full text shows on hover.
- The Users by Type chart fits its widget.
- A sheet closes even if putting back its unsaved edits fails.

---
## Upgrading

- **Requires** `@fleetbase/ember-core` and `@fleetbase/ember-ui` **^0.5.0** and console **>=0.10.0**.
- No server changes, migrations or settings: IAM is an engine only.

---
## Need help?
- [GitHub Discussions](https://github.com/fleetbase/fleetbase/discussions)
- [Discord](https://discord.gg/HnTqQ6zAVn)
---
