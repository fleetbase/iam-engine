/**
 * Turns permission records named `<service> <action> <resource>` (e.g. "fleet-ops update driver") into a grid of
 * modules → resources → columns, for the role editor (K2). Pure: it takes records with `id` and `name` and
 * returns plain objects.
 */

/** The grid's columns, each a set of actions. View takes the three read actions: see (menu), list and view. */
export const MATRIX_COLUMNS = [
    { id: 'view', actions: ['see', 'list', 'view'] },
    { id: 'create', actions: ['create'] },
    { id: 'update', actions: ['update'] },
    { id: 'delete', actions: ['delete'] },
    { id: 'export', actions: ['export'] },
];

const NAMED = new Set(MATRIX_COLUMNS.flatMap((column) => column.actions));

/** How modules are named where their service id doesn't read well on its own. */
const MODULE_LABELS = { 'fleet-ops': 'Fleet-Ops', iam: 'IAM', 'registry-bridge': 'Extensions', developers: 'Developers' };

/** "fuel-provider-transaction" → "Fuel provider transaction" */
export function humanizeSegment(value = '') {
    const text = String(value).replace(/[-_]+/g, ' ').trim();
    return text ? text[0].toUpperCase() + text.slice(1) : '';
}

/**
 * @param {Array<{id: String, name: String}>} permissions
 * @return {Array<{id, label, resources: Array<{id, label, all, columns: Object<String, Array>, other: Array}>}>}
 *   `all` is the resource's `*` permission, if any; `columns[id]` the permissions behind a column; `other` the
 *   actions no column names (import, refund, …).
 */
export function buildPermissionMatrix(permissions = []) {
    const modules = new Map();

    for (const permission of permissions) {
        const [service, action, ...rest] = String(permission?.name ?? '').split(' ');
        const resourceName = rest.join(' ');
        if (!service || !action || !resourceName) {
            continue;
        }

        if (!modules.has(service)) {
            modules.set(service, { id: service, label: MODULE_LABELS[service] ?? humanizeSegment(service), resources: new Map() });
        }
        const resources = modules.get(service).resources;
        if (!resources.has(resourceName)) {
            resources.set(resourceName, {
                id: `${service}:${resourceName}`,
                label: humanizeSegment(resourceName),
                all: null,
                columns: Object.fromEntries(MATRIX_COLUMNS.map((column) => [column.id, []])),
                other: [],
            });
        }
        const resource = resources.get(resourceName);

        if (action === '*') {
            resource.all = permission;
        } else if (NAMED.has(action)) {
            const column = MATRIX_COLUMNS.find((candidate) => candidate.actions.includes(action));
            resource.columns[column.id].push(permission);
        } else {
            resource.other.push(permission);
        }
    }

    return [...modules.values()]
        .map((module) => ({
            ...module,
            resources: [...module.resources.values()].sort((a, b) => a.label.localeCompare(b.label)),
        }))
        .sort((a, b) => a.label.localeCompare(b.label));
}

/** Every specific (non-`*`) permission of a resource. */
export function resourcePermissions(resource) {
    return [...Object.values(resource.columns).flat(), ...resource.other];
}
