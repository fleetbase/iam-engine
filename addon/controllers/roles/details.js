import Controller from '@ember/controller';
import { inject as service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { scheduleOnce } from '@ember/runloop';
import { task } from 'ember-concurrency';
import { buildPermissionMatrix, resourcePermissions, MATRIX_COLUMNS } from '../../utils/permission-matrix';

const COLUMN_IDS = [...MATRIX_COLUMNS.map((column) => column.id), 'other'];

const toArray = (value) => (typeof value?.toArray === 'function' ? value.toArray() : [...(value ?? [])]);

/**
 * A role's permissions as a grid (K2): modules group their resources, each cell is one kind of action on one
 * resource. Cells show what the role grants, what its policies already grant (inherited) and what changed; the
 * change bar saves or discards the draft.
 */
export default class RolesDetailsController extends Controller {
    @service store;
    @service intl;
    @service notifications;
    @service hostRouter;
    @service contextBar;
    @service abilities;
    @service roleActions;

    columns = COLUMN_IDS;

    /** All permissions there are, as the grid. */
    @tracked matrix = [];

    /** Permission ids the role has as saved, and as edited. */
    @tracked original = new Set();
    @tracked draft = new Set();

    @tracked query = '';
    @tracked grantedOnly = false;
    @tracked expanded = new Set();

    #catalog = new Map();

    load(role) {
        this.original = new Set(toArray(role.permissions).map((permission) => permission.id));
        this.draft = new Set(this.original);
        this.loadCatalog.perform();
    }

    reset() {
        this.query = '';
        this.grantedOnly = false;
        this.expanded = new Set();
    }

    @task *loadCatalog() {
        try {
            const permissions = toArray(yield this.store.query('permission', { guard_name: this.model?.guard_name ?? 'sanctum', limit: -1 }));
            this.#catalog = new Map(permissions.map((permission) => [permission.id, permission]));
            this.matrix = buildPermissionMatrix(permissions);
            // Open the modules the role already touches.
            this.expanded = new Set(this.matrix.filter((module) => module.resources.some((resource) => this.resourceTouched(resource, this.draft))).map((module) => module.id));
        } catch (error) {
            this.notifications.serverError(error);
        }
    }

    get canEdit() {
        return this.model?.is_mutable !== false && this.abilities.can('iam update role');
    }

    /** Permission ids the role's policies grant. */
    get inherited() {
        const ids = new Set();
        for (const policy of toArray(this.model?.policies)) {
            for (const permission of toArray(policy.permissions)) {
                ids.add(permission.id);
            }
        }
        return ids;
    }

    get policies() {
        return toArray(this.model?.policies).map((policy) => ({ id: policy.id, name: policy.name, count: toArray(policy.permissions).length }));
    }

    // ── cells ───────────────────────────────────────────────────────────────

    permissionsOf(resource, column) {
        return column === 'other' ? resource.other : resource.columns[column];
    }

    cellState(resource, column, granted, inherited = null) {
        const permissions = this.permissionsOf(resource, column);
        if (!permissions.length) {
            return 'none';
        }
        if (resource.all && granted.has(resource.all.id)) {
            return 'on';
        }
        const count = permissions.filter((permission) => granted.has(permission.id)).length;
        if (count === permissions.length) {
            return 'on';
        }
        if (inherited && ((resource.all && inherited.has(resource.all.id)) || permissions.every((permission) => granted.has(permission.id) || inherited.has(permission.id)))) {
            return 'inherited';
        }
        return count ? 'partial' : 'off';
    }

    resourceTouched(resource, granted) {
        return (resource.all && granted.has(resource.all.id)) || resourcePermissions(resource).some((permission) => granted.has(permission.id));
    }

    /** The grid as rows to draw: a header per module, then its resources when it is open. */
    get rows() {
        const query = this.query.trim().toLowerCase();
        const inherited = this.inherited;
        const rows = [];

        for (const module of this.matrix) {
            const resources = module.resources.filter((resource) => {
                if (this.grantedOnly && !this.resourceTouched(resource, this.draft) && !this.resourceTouched(resource, inherited)) {
                    return false;
                }
                if (!query) {
                    return true;
                }
                const haystack = `${module.label} ${resource.label} ${[...resourcePermissions(resource), resource.all]
                    .filter(Boolean)
                    .map((permission) => permission.name)
                    .join(' ')}`.toLowerCase();
                return haystack.includes(query);
            });
            if (!resources.length) {
                continue;
            }

            const open = query ? true : this.expanded.has(module.id);
            const granted = module.resources.filter((resource) => this.resourceTouched(resource, this.draft)).length;
            rows.push({ type: 'module', id: module.id, label: module.label, open, granted, total: module.resources.length });

            if (!open) {
                continue;
            }
            for (const resource of resources) {
                rows.push({
                    type: 'resource',
                    id: resource.id,
                    label: resource.label,
                    resource,
                    other: resource.other.map((permission) => permission.name.split(' ')[1]).join(', '),
                    cells: this.columns.map((column) => {
                        const state = this.cellState(resource, column, this.draft, inherited);
                        const before = this.cellState(resource, column, this.original, inherited);
                        return { column, state, changed: state !== before && state !== 'none' ? (state === 'on' ? 'added' : 'removed') : null };
                    }),
                });
            }
        }
        return rows;
    }

    // ── changes ─────────────────────────────────────────────────────────────

    get added() {
        return [...this.draft].filter((id) => !this.original.has(id));
    }

    get removed() {
        return [...this.original].filter((id) => !this.draft.has(id));
    }

    get changeCount() {
        return this.added.length + this.removed.length;
    }

    /** "+fleet-ops update driver, −fleet-ops delete place, and 3 more" */
    get changeSummary() {
        const names = [...this.added.map((id) => `+${this.#catalog.get(id)?.name ?? id}`), ...this.removed.map((id) => `−${this.#catalog.get(id)?.name ?? id}`)];
        const shown = names.slice(0, 3).join(', ');
        return names.length > 3 ? this.intl.t('iam.roles.details.and-more', { list: shown, count: names.length - 3 }) : shown;
    }

    @action toggleCell(resource, column) {
        if (!this.canEdit) {
            return;
        }
        const permissions = this.permissionsOf(resource, column);
        if (!permissions.length) {
            return;
        }
        const next = new Set(this.draft);
        const wasOn = this.cellState(resource, column, next) === 'on';

        // A resource granted as a whole (`*`) is spelled out first, so one column can change.
        if (resource.all && next.has(resource.all.id)) {
            next.delete(resource.all.id);
            resourcePermissions(resource).forEach((permission) => next.add(permission.id));
        }
        permissions.forEach((permission) => (wasOn ? next.delete(permission.id) : next.add(permission.id)));
        this.draft = next;
    }

    @action toggleModule(id) {
        const next = new Set(this.expanded);
        next.has(id) ? next.delete(id) : next.add(id);
        this.expanded = next;
    }

    @action search(event) {
        this.query = event.target.value ?? '';
    }

    @action showGranted(value) {
        this.grantedOnly = value;
    }

    @action discard() {
        this.draft = new Set(this.original);
    }

    @task *save() {
        const role = this.model;
        const kept = toArray(role.permissions).filter((permission) => this.draft.has(permission.id));
        const keptIds = new Set(kept.map((permission) => permission.id));
        const added = [...this.draft]
            .filter((id) => !keptIds.has(id))
            .map((id) => this.#catalog.get(id))
            .filter(Boolean);
        role.permissions = [...kept, ...added];
        try {
            yield role.save();
            this.original = new Set(this.draft);
            this.notifications.success(this.intl.t('iam.roles.index.changes-role-saved'));
        } catch (error) {
            role.rollbackAttributes?.();
            this.notifications.serverError(error);
        }
    }

    @action editRole() {
        return this.roleActions.editRole(this.model);
    }

    @action back() {
        return this.hostRouter.transitionTo('console.iam.roles.index');
    }

    /** The last crumb names the role; the window too. */
    @action nameCrumb() {
        scheduleOnce('afterRender', this, this.applyCrumb);
    }

    applyCrumb() {
        const crumbs = this.contextBar?.defaultCrumbs ?? [];
        const last = crumbs[crumbs.length - 1];
        if (last && this.model?.name) {
            this.contextBar.setCrumbs([...crumbs.slice(0, -1), { ...last, label: this.model.name }]);
        }
        this.contextBar?.setChips?.(this.changeCount ? [{ label: this.intl.t('iam.roles.details.unsaved', { count: this.changeCount }), tone: 'warn' }] : []);
    }
}
