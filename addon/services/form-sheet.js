import Service, { inject as service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import { action, get, set, setProperties } from '@ember/object';
import { guidFor } from '@ember/object/internals';

/**
 * Opens IAM's record forms (create/edit a user, role, group or policy, invite a user) as sheets
 * that slide over the page, the way the canvas opens a record over its list. Sheets stack: a form
 * opened from a sheet sits on top of it.
 *
 * `show(component, options)` takes the same component and options as `modalsManager.show`, so the
 * actions services did not change shape: `confirm(modal, done)` gets an object with the modal API
 * it used (`startLoading`, `stopLoading`, `done`, `getOption`, `setOption`), `keepOpen`, `onConfirm`,
 * `onDecline` and `onFinish` behave as they did, and the form components read `@options`.
 *
 * The sheets render in `<IamFormSheets />` (the IAM application template). Opened when no IAM page
 * is on screen, as when another engine calls an IAM action, the form falls back to the modal.
 */
export default class FormSheetService extends Service {
    @service modalsManager;
    @tracked sheets = [];
    hosts = 0;

    /** A host (`<IamFormSheets />`) is rendered and will show the sheets. */
    registerHost() {
        this.hosts++;
        return () => {
            this.hosts = Math.max(0, this.hosts - 1);
            if (this.hosts === 0) {
                this.sheets = [];
            }
        };
    }

    @action show(component, options = {}) {
        if (this.hosts === 0) {
            return this.modalsManager.show(component, options);
        }

        // The options object itself, so an action's own callbacks can `setOption(options, …)` on it.
        const sheet = { id: guidFor({}), component, options };
        sheet.modal = this.#modalFor(sheet);
        this.sheets = [...this.sheets, sheet];
        return sheet;
    }

    /**
     * Sets an option of the form opened with `options`: on its sheet, or on the modal it fell back to.
     */
    setOption(options, key, value) {
        if (this.sheets.some((sheet) => sheet.options === options)) {
            return set(options, key, value);
        }
        return this.modalsManager.setOption(key, value);
    }

    /** The accept button, as `modalsManager.onClickConfirmWithDone`. */
    @action confirm(sheet) {
        const done = () => this.done(sheet, 'onConfirm');
        const { confirm, keepOpen } = sheet.options;
        if (typeof confirm !== 'function') {
            return done();
        }

        const response = confirm(sheet.modal, done);
        if (keepOpen === true) {
            return;
        }
        if (response && typeof response.then === 'function') {
            return response.finally(done);
        }
    }

    /** Cancel, the × and Escape, as `modalsManager.onClickDeclineWithDone`; unsaved edits are put back. */
    @action decline(sheet) {
        const { decline, keepOpen, rollback, isLoading } = sheet.options;
        if (isLoading) {
            return;
        }

        const done = () => this.done(sheet, 'onDecline');
        if (typeof rollback === 'function') {
            try {
                rollback();
            } catch (error) {
                // Putting the record back must never keep the sheet open.
                console.warn('[form-sheet] rollback failed', error);
            }
        }
        if (typeof decline !== 'function') {
            return done();
        }

        const response = decline(sheet.modal, done);
        if (keepOpen === true) {
            return;
        }
        if (response && typeof response.then === 'function') {
            return response.finally(done);
        }
        return done();
    }

    /** Closes the sheet and runs its `onConfirm`/`onDecline` and `onFinish` callbacks. */
    done(sheet, callbackName) {
        if (!this.sheets.includes(sheet)) {
            return;
        }

        this.sheets = this.sheets.filter((open) => open !== sheet);
        const callback = callbackName ? get(sheet.options, callbackName) : null;
        if (typeof callback === 'function') {
            callback(sheet.options);
        }
        if (typeof sheet.options.onFinish === 'function') {
            sheet.options.onFinish(sheet.options);
        }
    }

    #modalFor(sheet) {
        const { options } = sheet;
        return {
            startLoading: () => set(options, 'isLoading', true),
            stopLoading: () => set(options, 'isLoading', false),
            done: (callbackName = 'onConfirm') => Promise.resolve(this.done(sheet, callbackName)),
            getOption: (key, defaultValue = null) => {
                const value = get(options, key);
                return value === undefined ? defaultValue : value;
            },
            getOptions: (keys = []) => Object.fromEntries(keys.map((key) => [key, get(options, key)])),
            setOption: (key, value) => set(options, key, value),
            setOptions: (values = {}) => setProperties(options, values),
        };
    }
}
