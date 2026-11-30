import type { CardConfig, CardMetaConfig, CardProps, CardMetaProps, CardSlots, CardMetaSlots }
  from './card.types';

import { mergeComponentSemanticLayers, mergeComponentSemantics } from '../style/semantic-style.engine';

/** Order of the current useMergeSemantic layers for Card. */
export function cardSemantics(context: CardConfig | undefined, props: CardProps) {
  return mergeComponentSemanticLayers<keyof CardSlots, CardProps>(context, props,
    ['root', 'header', 'body', 'title', 'extra', 'actions', 'cover']);
}

// Merges classes and styles for the five Card.Meta slots from context and local props.
export function cardMetaSemantics(context: CardMetaConfig | undefined, props: CardMetaProps) {
  return mergeComponentSemantics<keyof CardMetaSlots, CardMetaProps>(context, props,
    ['root', 'section', 'avatar', 'title', 'description']);
}
