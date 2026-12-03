import template from '../vendor/progress-prefix.css.js';
import { createStatusPrefixStyles } from '../icon/icon-prefix.engine';

const rootStates = new Set(['', '-rtl', '-line', '-circle', '-inline-circle', '-small', '-steps',
  '-show-info', '-status-normal', '-status-exception', '-status-active', '-status-success',
  '-line-align-start', '-line-align-center', '-line-align-end', '-line-position-inner',
  '-line-position-outer']);

/** Keeps line and circle indicator sizes under the owning Progress and icon prefixes. */
export const getProgressPrefixCss = createStatusPrefixStyles(template, 'progress', rootStates);
