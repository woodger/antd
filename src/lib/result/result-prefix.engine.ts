import template from '../vendor/result-prefix.css.js';
import { createStatusPrefixStyles } from '../icon/icon-prefix.engine';

const rootStates = new Set(['', '-rtl', '-success', '-error', '-info', '-warning']);

/** Scopes component rules and the icon size to the active Result namespaces. */
export const getResultPrefixCss = createStatusPrefixStyles(template, 'result', rootStates);
