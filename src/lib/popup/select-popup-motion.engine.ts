// Resolves rc-select popup motion names and scopes the pinned motion CSS to the same owner.
import getTemplate from '../vendor/tree-select-popup-motion.css.js';

/** Resolves the Ant Design 6.6.8 default and applies rc-select 1.10.1 precedence. */
export function selectPopupMotionName(
  animation: string | undefined,
  transitionName: string | undefined,
  selectPrefix: string,
  rootPrefix: string
) {
  return animation ? `${selectPrefix}-dropdown-${animation}`
    : transitionName === undefined ? `${rootPrefix}-slide-up` : transitionName;
}

/** Uses the bundled stylesheet for the default namespace and scopes other prefixes to their owner. */
export function selectPopupMotionCss(selectPrefix: string, rootPrefix: string) {
  if (selectPrefix === 'ant-select' && rootPrefix === 'ant') {
    return undefined;
  }

  const owner = `:where([data-ant-select-prefix=${JSON.stringify(selectPrefix)}]`
    + `[data-ant-select-root-prefix=${JSON.stringify(rootPrefix)}]`
    + ':is([data-ant-tree-select-motion],[data-ant-cascader-motion],[data-ant-select-popup-motion]))';
  return getTemplate().replace(/\.ant-select-dropdown([-\w]*)|\.ant-(slide|move)-/g,
    (_match, suffix: string | undefined, kind: string | undefined) => suffix !== undefined
      ? `.${selectPrefix}-dropdown${suffix}${owner}` : `.${rootPrefix}-${kind}-`
  ).replace(/<\/style/gi, '<\\/style');
}
