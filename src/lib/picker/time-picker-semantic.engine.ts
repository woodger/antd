// Combines the wrapper and generated TimePicker layers. Only standalone single-time fields
// resolve the semantic provider twice.
import type {
  TimePickerConfig,
  TimePickerMultipleProps,
  TimePickerProps,
  TimePickerSlots,
  TimePickerPopupSlots
} from './time-picker.types';
import type { CSSStyle } from '../style/inline-style.types';
import { mergePickerStyleLayers, pickerStyleText } from './picker-style.engine';

/** Reserves the order of the sources and translates the string popup into the root slot. */
export function mergePickerSlots(values: (TimePickerSlots | undefined)[], separator: string) {
  /** Normalizes the recording of the slot for the general circumvention of classes and styles. */
  const popup = (value: TimePickerSlots | undefined): TimePickerPopupSlots =>
    typeof value?.popup === 'string' ? { root: value.popup } : value?.popup ?? {};
  /** Returns undefined when the slot does not have a single source. */
  const join = (parts: (string | undefined)[]) =>
    parts.filter(Boolean).join(separator) || undefined;

  return {
    root: join(values.map(value => value?.root)),
    prefix: join(values.map(value => value?.prefix)),
    input: join(values.map(value => value?.input)),
    suffix: join(values.map(value => value?.suffix)),
    popup: {
      root: join(values.map(value => popup(value).root)),
      content: join(values.map(value => popup(value).content)),
      item: join(values.map(value => popup(value).item)),
      footer: join(values.map(value => popup(value).footer)),
      container: join(values.map(value => popup(value).container))
    }
  };
}

type SlotOptions<Props extends object, Value = string> = TimePickerSlots<Value>
  | ((info: { props: Props; }) => TimePickerSlots<Value> | undefined);

interface AppearanceConfig<Props extends object> {
  classNames?: SlotOptions<Props>;
  styles?: SlotOptions<Props, CSSStyle>;
  style?: CSSStyle;
}

/** Merges the provider and local slots against the props of the picker being rendered. */
function mergeTimePickerAppearance<Props extends object>(
  props: Props,
  config: AppearanceConfig<NoInfer<Props>> | undefined,
  localClasses: SlotOptions<Props> | undefined,
  localStyles: SlotOptions<Props, CSSStyle> | undefined
) {
  /** Each callback receives the same props for this pass through the style layers. */
  const resolve = <Value>(value: SlotOptions<Props, Value> | undefined) =>
    typeof value === 'function' ? value({ props }) : value;
  const providerClasses = config?.classNames;
  const providerStyles = config?.styles;

  return {
    classes: mergePickerSlots([resolve(providerClasses), resolve(localClasses)], ' '),
    styles: mergePickerStyleLayers([
      resolve(providerStyles), { root: config?.style }, resolve(localStyles)
    ])
  };
}

/** Semantic layers are outer TimePicker/inner SinglePicker, including callbacks order. */
export function timePickerSemantic<DateType extends object>(
  props: TimePickerProps<'time', DateType> | TimePickerMultipleProps<DateType>,
  config: TimePickerConfig | undefined,
  resolved: Pick<TimePickerProps, 'variant' | 'size' | 'disabled'>,
  standalone = true
) {
  if (props.multiple) {
    const resolvedProps = { ...props, size: resolved.size, disabled: resolved.disabled };
    const appearance = mergeTimePickerAppearance(resolvedProps, config, props.classNames, props.styles);
    return { classes: appearance.classes, styles: pickerStyleText(appearance.styles, props.style) };
  }
  const outerProps = standalone
    ? { ...props, variant: resolved.variant }
    : { ...props, size: resolved.size, disabled: resolved.disabled, status: props.status,
      variant: props.variant };
  const outer = mergeTimePickerAppearance(outerProps, config, props.classNames, props.styles);
  if (!standalone) {
    return { classes: outer.classes, styles: pickerStyleText(outer.styles, props.style) };
  }

  // The wrapper always supplies a popup root, even when it carries no declarations.
  const forwardedStyles = { ...outer.styles, popup: { root: undefined, ...outer.styles.popup } };
  const innerProps: TimePickerProps<'time', DateType> = {
    ...outerProps,
    ...resolved,
    classNames: outer.classes,
    styles: forwardedStyles,
    renderExtraFooter: props.renderExtraFooter
  };

  const inner = mergeTimePickerAppearance(innerProps, config, outer.classes, forwardedStyles);
  return { classes: inner.classes, styles: pickerStyleText(inner.styles, props.style) };
}
