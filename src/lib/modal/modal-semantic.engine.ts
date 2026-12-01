// Resolves provider and local slots while retaining property overrides until each DOM part is styled.
import type { HTMLAttributes } from 'svelte/elements';
import { mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
import type { CSSStyle } from '../style/inline-style.types';
import type {
  ModalConfig, ModalPartAttributes, ModalProps, ModalSemantic, ModalSemanticName, ModalSemanticSlots
} from './modal.types';

const slots: readonly ModalSemanticName[] = [
  'root', 'wrapper', 'mask', 'container', 'close', 'header', 'title', 'body', 'footer'
];

export interface ModalSemanticBody {
  className?: string;
  style?: string;
}

/** Calculates only the transferred semantic setting option. */
function readSlots<Value>(value: ModalSemantic<Value> | undefined, info: { props: ModalProps; }) {
  return typeof value === 'function' ? value(info) : value;
}

/** The classes are folded, inline CSS of the owner is located after the provider's settings. */
export function resolveModalSemantics(props: ModalProps, config?: ModalConfig) {
  const info = { props };
  const providerClasses = readSlots(config?.classNames, info);
  const localClasses = readSlots(props.classNames, info);
  const providerStyles = readSlots(config?.styles, info);
  const localStyles = readSlots(props.styles, info);
  const classes: ModalSemanticSlots = {};
  const styles: ModalSemanticSlots<CSSStyle> = {};

  for (const key of slots) {
    classes[key] = [providerClasses?.[key], localClasses?.[key]].filter(Boolean).join(' ') || undefined;
    styles[key] = mergeInlineStyleLayers(providerStyles?.[key], localStyles?.[key]) || undefined;
  }

  return { classes, styles };
}

/** Explicit class and style DOM-parts replace the semantic value of the same name. */
export function resolveModalPart<Node extends HTMLElement>(
  props: ModalPartAttributes<Node> | undefined,
  fallbackClass: HTMLAttributes<Node>['class'],
  fallbackStyle: CSSStyle | undefined
) {
  const { class: className, style, ...attributes } = props ?? {};
  return {
    classes: props && 'class' in props ? className : fallbackClass,
    style: props && 'style' in props ? style ?? undefined : fallbackStyle,
    attributes
  };
}
