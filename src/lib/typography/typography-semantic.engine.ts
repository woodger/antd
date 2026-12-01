// Merges Typography semantic layers. The root and editor retain property clears
// for the theme and TextArea layers applied by their respective renderers.
import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
import type { CSSStyle } from '../style/inline-style.types';
import type {
  TypographyConfig,
  TypographySemantic,
  TypographySemanticProps,
  TypographySlots
} from './typography.types';

/** Resolves provider and local styles using the same public component props. */
export function typographySemantics(
  context: TypographyConfig | undefined,
  classes: TypographySemantic | undefined,
  styles: TypographySemantic<CSSStyle> | undefined,
  props: TypographySemanticProps
) {
  /** Uses an empty record when the caller leaves a layer unset. */
  const resolve = <Value>(value: TypographySemantic<Value> | undefined) =>
    (typeof value === 'function' ? value({ props }) : value) ?? {};
  const contextClasses = resolve(context?.classNames);
  const localClasses = resolve(classes);
  const contextStyles = resolve(context?.styles);
  const localStyles = resolve(styles);
  const classNames: TypographySlots = {};
  for (const name of ['root', 'actions', 'action', 'textarea'] as const) {
    classNames[name] = [name === 'root' && context?.class, contextClasses[name], localClasses[name]]
      .filter(Boolean).join(' ') || undefined;
  }

  return {
    classNames,
    styles: {
      root: mergeInlineStyleLayers(contextStyles.root, context?.style, localStyles.root)
        || undefined,
      actions: inlineStyleText(contextStyles.actions, localStyles.actions) || undefined,
      action: inlineStyleText(contextStyles.action, localStyles.action) || undefined,
      textarea: mergeInlineStyleLayers(contextStyles.textarea, localStyles.textarea) || undefined
    }
  };
}
