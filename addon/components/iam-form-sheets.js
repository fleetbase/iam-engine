import Component from '@glimmer/component';
import { inject as service } from '@ember/service';
import { registerDestructor } from '@ember/destroyable';

/**
 * `<IamFormSheets />` — renders the forms `formSheet.show` opened, each a sheet over the page
 * (`Layout::OverlaySheet`: a `Sheet` on the canvas, the right-hand overlay in the classic layout).
 * The form component draws the fields; the sheet brings the title, the record's extension buttons
 * and the Cancel / accept footer the modal had.
 */
export default class IamFormSheetsComponent extends Component {
    @service formSheet;

    constructor() {
        super(...arguments);
        registerDestructor(this, this.formSheet.registerHost());
    }
}
