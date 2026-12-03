import template from '../vendor/alert-prefix.css.js';
import { createStatusPrefixStyles } from '../icon/icon-prefix.engine';

const rootStates = new Set([
  '', '-success', '-info', '-warning', '-error', '-filled', '-outlined', '-with-description',
  '-no-icon', '-banner', '-rtl'
]);

/** Scopes component and close-icon rules to the corresponding Alert instance. */
export const getAlertPrefixCss = createStatusPrefixStyles(template, 'alert', rootStates);
