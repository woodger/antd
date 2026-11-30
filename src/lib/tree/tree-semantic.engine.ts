// Resolves Tree surfaces. Direct CSS text uses the native root contract.
// Direct CSS objects target the inner list, and semantic styles keep their slots.
import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
import type {
  TreeClassNames, TreeConfig, TreeProps, TreeSemanticName, TreeSemanticValue
} from './tree.types';

const slots = ['root', 'item', 'itemIcon', 'itemTitle', 'itemSwitcher'] as const;

/** Resolves each style or class callback with the same public Tree props. */
function resolveSlots<Data extends object, Value>(
  value: TreeSemanticValue<Partial<Record<TreeSemanticName, Value>>, Data> | undefined,
  props: TreeProps<Data>
): Partial<Record<TreeSemanticName, Value>> {
  return (typeof value === 'function' ? value({ props }) : value) ?? {};
}

/** Keeps row and root properties available to clear node styles and theme declarations. */
export function treeSemantics<Data extends object>(
  context: TreeConfig | undefined,
  props: TreeProps<Data>
) {
  const providerClasses = resolveSlots(context?.classNames, props);
  const localClasses = resolveSlots(props.classNames, props);
  const providerStyles = resolveSlots(context?.styles, props);
  const localStyles = resolveSlots(props.styles, props);
  const providerStyle = context?.style;
  const localStyle = props.style;
  const classes: TreeClassNames = {};

  for (const slot of slots) {
    classes[slot] = [providerClasses[slot], localClasses[slot]].filter(Boolean).join(' ')
      || undefined;
  }

  const root = mergeInlineStyleLayers(
    providerStyles.root,
    typeof providerStyle === 'string' ? providerStyle : undefined,
    localStyles.root,
    typeof localStyle === 'string' ? localStyle : undefined
  );
  const item = mergeInlineStyleLayers(providerStyles.item, localStyles.item);
  const listStyle = inlineStyleText(
    typeof providerStyle === 'string' ? undefined : providerStyle,
    typeof localStyle === 'string' ? undefined : localStyle,
    // Upstream forces relative positioning so the list can anchor its virtual scrollbars.
    { position: 'relative' }
  );

  return {
    classes,
    styles: {
      root,
      item,
      itemIcon: inlineStyleText(providerStyles.itemIcon, localStyles.itemIcon) || undefined,
      itemTitle: inlineStyleText(providerStyles.itemTitle, localStyles.itemTitle) || undefined,
      itemSwitcher: inlineStyleText(providerStyles.itemSwitcher, localStyles.itemSwitcher)
        || undefined
    },
    listStyle
  };
}
