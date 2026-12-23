import Route from '@ember/routing/route';
import { inject as service } from '@ember/service';

export default class RolesDetailsRoute extends Route {
    @service store;
    @service abilities;
    @service notifications;
    @service hostRouter;
    @service intl;

    beforeModel() {
        if (this.abilities.cannot('iam view role')) {
            this.notifications.warning(this.intl.t('common.unauthorized-access'));
            return this.hostRouter.transitionTo('console.iam.roles.index');
        }
    }

    /** The role with its policies and their permissions, which it inherits. */
    async model({ id }) {
        const role = await this.store.findRecord('role', id, { reload: true });
        const policies = await role.policies;
        await Promise.all((policies?.toArray?.() ?? [...(policies ?? [])]).map((policy) => policy.permissions));
        return role;
    }

    setupController(controller, model) {
        super.setupController(...arguments);
        controller.load(model);
    }

    resetController(controller, isExiting) {
        if (isExiting) {
            controller.reset();
        }
    }
}
