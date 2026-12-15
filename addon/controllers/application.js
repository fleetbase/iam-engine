import Controller from '@ember/controller';
import { inject as service } from '@ember/service';
import { action } from '@ember/object';
import { shellState } from '@fleetbase/ember-ui/services/shell';
import { IAM_PAGES } from '../extension';

const DESCRIPTIONS = {
    dashboard: 'Identity and access overview.',
    user: 'Manage team member accounts.',
    group: 'Organize users into access groups.',
    roles: 'Define reusable permission bundles.',
    policies: 'Manage fine-grained access policies.',
};

const KEYWORDS = {
    dashboard: ['home', 'overview', 'metrics'],
    user: ['identity', 'accounts', 'members', 'people', 'team'],
    group: ['teams', 'memberships'],
    roles: ['access levels'],
    policies: ['permissions', 'rules'],
};

export default class ApplicationController extends Controller {
    @service intl;
    @service abilities;
    @service fetch;

    /** On the canvas the dock flyout lists IAM's pages (registered in extension.js), so the sidebar is not yielded. */
    get isCanvas() {
        return shellState.isCanvas;
    }

    get navigationItems() {
        const t = (key) => this.intl.t(key);
        return IAM_PAGES.map(([key, , icon, route, permission, ability]) => ({
            label: t(`iam.common.${key}`),
            description: DESCRIPTIONS[key],
            icon,
            route: `console.iam.${route}`,
            ...(permission ? { permission } : {}),
            ...(ability ? { visible: this.can(ability) } : { tooltip: true }),
            keywords: KEYWORDS[key],
        }));
    }

    can(permission) {
        try {
            return this.abilities.can(permission);
        } catch (_) {
            return true;
        }
    }

    @action
    async searchNavigation({ query, limit = 12 }) {
        const trimmedQuery = query?.trim();

        if (!trimmedQuery) {
            return [];
        }

        try {
            const response = await this.fetch.get('iam/search', {
                query: trimmedQuery,
                limit,
            });

            return response.results ?? [];
        } catch (_) {
            return [];
        }
    }
}
