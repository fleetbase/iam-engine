import buildRoutes from 'ember-engines/routes';

export default buildRoutes(function () {
    this.route('home', { path: '/' }, function () {});
    this.route('users', function () {
        this.route('index', { path: '/' });
    });
    this.route('groups', function () {});
    this.route('roles', function () {
        // A role in its own window (K2): what it grants, by resource and action.
        this.route('details', { path: '/:id' });
    });
    this.route('policies', function () {});
});
