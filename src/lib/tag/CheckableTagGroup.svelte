<script lang="ts" generics="Value extends CheckableTagValue = CheckableTagValue,
  Multiple extends boolean = false">
  import '../style/base.css';
  import '../vendor/tag-group.css';
  import { untrack } from 'svelte';
  import CheckableTag from './CheckableTag.svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { connectTagStyle } from './tag-style.dom';
  import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
  import type { CSSStyle } from '../style/inline-style.types';
  import { getTagPrefixCss } from './tag-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import type {
    CheckableTagGroupProps,
    CheckableTagGroupSemantic,
    CheckableTagOption,
    CheckableTagValue
  } from './tag.types';

  let {
    nativeElement = $bindable(),
    ...props
  }: CheckableTagGroupProps<Value, Multiple> = $props();
  // The rest proxy retains the original prop variant. TypeScript loses its discriminant
  // when it omits nativeElement from the generic type.
  let groupProps = $derived(props as CheckableTagGroupProps<Value>);
  const config = useConfig();
  const componentTheme = useComponentTheme('Tag');
  let prefix = $derived(config.getPrefixCls('tag', groupProps.prefixCls));
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getTagPrefixCss(prefix));
  let groupPrefix = $derived(`${prefix}-checkable-group`);
  let innerValue = $state.raw<Value | Value[] | null | undefined>(
    untrack(() => groupProps.defaultValue)
  );
  let previous = untrack(() => groupProps.value);
  let selected = $derived(groupProps.value !== undefined ? groupProps.value : innerValue);
  // Keep the stored selection while preparing the values shown in either mode.
  const selectedValues = $derived.by<readonly Value[]>(() => {
    if (Array.isArray(selected)) {
      return selected;
    }

    return selected == null ? [] : [selected];
  });
  let options = $derived<CheckableTagOption<Value>[]>(Array.isArray(groupProps.options)
    ? groupProps.options.map(option => option !== null && typeof option === 'object'
      ? option as CheckableTagOption<Value> : { value: option, label: option })
    : []);
  let attributes = $derived(Object.fromEntries(Object.entries(groupProps).filter(([key]) =>
    key === 'role' || key.startsWith('aria-') || key.startsWith('data-')
  )));

  // As upstream, Tag config is typed for Tag, but group callbacks receive the group's raw props.
  const resolve = <SlotValue>(value: CheckableTagGroupSemantic<Value, SlotValue> | undefined) =>
    (typeof value === 'function' ? value({ props: groupProps }) : value) ?? {};
  let contextClasses = $derived(resolve(
    config.tag?.classNames as CheckableTagGroupSemantic<Value> | undefined
  ));
  let localClasses = $derived(resolve(groupProps.classNames));
  let contextStyles = $derived(resolve(
    config.tag?.styles as CheckableTagGroupSemantic<Value, CSSStyle> | undefined
  ));
  let localStyles = $derived(resolve(groupProps.styles));
  let rootLayers = $derived([
    componentTheme.style, contextStyles.root, config.tag?.style, localStyles.root, groupProps.style
  ]);
  let rootStyle = $derived(inlineStyleText(...rootLayers) || undefined);

  $effect.pre(() => {
    const next = groupProps.value;
    if (!Object.is(next, previous)) innerValue = next;
    previous = next;
  });

  function rootStyles(node: HTMLDivElement) {
    const update = connectTagStyle(node);
    $effect(() => update(rootLayers));
  }

  function handleChange(checked: boolean, option: CheckableTagOption<Value>) {
    if (groupProps.multiple) {
      const next = checked
        ? [...selectedValues, option.value] : selectedValues.filter(value => value !== option.value);
      innerValue = next;
      groupProps.onChange?.(next);
    }
    else {
      const next = checked ? option.value : null;
      innerValue = next;
      groupProps.onChange?.(next);
    }
  }
</script>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`tag-prefix:${prefix}`} />{/if}<div
  {...attributes}
  bind:this={nativeElement}
  id={groupProps.id}
  class={[
    groupPrefix,
    'ant-tag-css-var',
    config.tag?.class,
    groupProps.rootClassName,
    groupProps.disabled && `${groupPrefix}-disabled`,
    config.direction === 'rtl' && `${groupPrefix}-rtl`,
    componentTheme.className,
    groupProps.class,
    contextClasses.root,
    localClasses.root
  ]}
  style={untrack(() => rootStyle)}
  {@attach rootStyles}
>
  {#each options as option (option.value)}
    <CheckableTag
      class={[
        `${groupPrefix}-item`, contextClasses.item, localClasses.item, option.className
      ].filter(Boolean).join(' ')}
      style={mergeInlineStyleLayers(contextStyles.item, localStyles.item, option.style)}
      checked={groupProps.multiple
        ? selectedValues.includes(option.value) : selectedValues[0] === option.value}
      disabled={groupProps.disabled}
      onChange={checked => handleChange(checked, option)}
      children={option.label}
    />
  {/each}
</div>
