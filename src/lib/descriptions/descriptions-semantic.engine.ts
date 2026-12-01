import type { DescriptionsConfig, DescriptionsProps, DescriptionsSlots } from './descriptions.types';
import { mergeComponentSemanticLayers } from '../style/semantic-style.engine';

export function descriptionsSemantics(
  context: DescriptionsConfig | undefined,
  props: DescriptionsProps
) {
  return mergeComponentSemanticLayers<keyof DescriptionsSlots, DescriptionsProps>(context, props,
    ['root', 'header', 'title', 'extra', 'label', 'content']);
}
