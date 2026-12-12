// Descriptions resolves slot overrides here. Breakpoints and row packing belong to the layout
// engine.

import type { DescriptionsConfig, DescriptionsProps, DescriptionsSlots } from './descriptions.types';
import { mergeComponentSemanticLayers } from '../style/semantic-style.engine';

// Combine provider and instance slots against the same resolved props.
export function descriptionsSemantics(
  context: DescriptionsConfig | undefined,
  props: DescriptionsProps
) {
  return mergeComponentSemanticLayers<keyof DescriptionsSlots, DescriptionsProps>(context, props,
    ['root', 'header', 'title', 'extra', 'label', 'content']);
}
