// Produces an CSS Grid for modified breakpoint. Scope is only associated with screen sizes.
import getTemplate from '../vendor/grid-responsive.css.js';
import { hashTokenString } from '../theme/theme-hash.engine';
import type { AliasToken } from '../theme/theme-token.types';

const mediaTokens = [
  'screenSMMin', 'screenMDMin', 'screenLGMin', 'screenXLMin', 'screenXXLMin', 'screenXXXLMin'
] as const;
const defaults = [576, 768, 992, 1200, 1600, 1920] as const;
type GridMediaTokens = Pick<AliasToken, typeof mediaTokens[number]>;

/** Threshold xs is unconditional; separate scope does not depend on custom cssVar.key/hashed. */
export function getGridMediaScope(token: GridMediaTokens): string | undefined {
  const sizes = mediaTokens.map(key => Number(token[key]));
  if (sizes.every((size, index) => size === defaults[index])) {
    return undefined;
  }

  return `ant-grid-media-${hashTokenString(sizes.join(','))}`;
}

/** Full source Col CSS replaces the default media, including base/xs and zero reset classes. */
export function getGridMediaCss(token: GridMediaTokens): string | undefined {
  const scope = getGridMediaScope(token);
  if (!scope) {
    return undefined;
  }

  return getTemplate().replace(/__ANT_GRID_MEDIA_SCOPE__/g, scope).replace(
    /@media \(min-width: (576|768|992|1200|1600|1920)px\)/g,
    (_, size: string) => {
      const index = defaults.indexOf(Number(size) as typeof defaults[number]);

      return `@media (min-width: ${Number(token[mediaTokens[index]])}px)`;
    }
  );
}
