<script lang="ts" generics="Value extends CheckableTagValue = CheckableTagValue">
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

  let { nativeElement = $bindable(), ...props }: CheckableTagGroupProps<Value> = $props();
  const config = useConfig();
  const componentTheme = useComponentTheme('Tag');
  let prefix = $derived(config.getPrefixCls('tag', props.prefixCls));
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getTagPrefixCss(prefix));
  let groupPrefix = $derived(`${prefix}-checkable-group`);
  let innerValue = $state.raw<Value | Value[] | null | undefined>(
    untrack(() => props.defaultValue)
  );
  let previous = untrack(() => props.value);
  let selected = $derived(props.value !== undefined ? props.value : innerValue);
  let options = $derived<CheckableTagOption<Value>[]>(Array.isArray(props.options)
    ? props.options.map(option => option !== null && typeof option === 'object'
      ? option as CheckableTagOption<Value> : { value: option, label: option })
    : []);
  let attributes = $derived(Object.fromEntries(Object.entries(props).filter(([key]) =>
    key === 'role' || key.startsWith('aria-') || key.startsWith('data-')
  )));

  // As upstream, Tag config is typed for Tag, but group callbacks receive the group's raw props.
  const resolve = <SlotValue>(value: CheckableTagGroupSemantic<Value, SlotValue> | undefined) =>
    (typeof value === 'function' ? value({ props }) : value) ?? {};
  let contextClasses = $derived(resolve(
    config.tag?.classNames as CheckableTagGroupSemantic<Value> | undefined
  ));
  let localClasses = $derived(resolve(props.classNames));
  let contextStyles = $derived(resolve(
    config.tag?.styles as CheckableTagGroupSemantic<Value, CSSStyle> | undefined
  ));
  let localStyles = $derived(resolve(props.styles));
  let rootLayers = $derived([
    componentTheme.style, contextStyles.root, config.tag?.style, localStyles.root, props.style
  ]);
  let rootStyle = $derived(inlineStyleText(...rootLayers) || undefined);

  $effect.pre(() => {
    const next = props.value;
    if (!Object.is(next, previous)) innerValue = next;
    previous = next;
  });

  function rootStyles(node: HTMLDivElement) {
    const update = connectTagStyle(node);
    $effect(() => update(rootLayers));
  }

  function handleChange(checked: boolean, option: CheckableTagOption<Value>) {
    if (props.multiple) {
      const values = (selected || []) as Value[];
      const next = checked
        ? [...values, option.value] : values.filter(value => value !== option.value);
      innerValue = next;
      props.onChange?.(next);
    }
    else {
      const next = checked ? option.value : null;
      innerValue = next;
      props.onChange?.(next);
    }
  }
</script>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`tag-prefix:${prefix}`} />{/if}<div
  {...attributes}
  bind:this={nativeElement}
  id={props.id}
  class={[
    groupPrefix,
    'ant-tag-css-var',
    config.tag?.class,
    props.rootClassName,
    props.disabled && `${groupPrefix}-disabled`,
    config.direction === 'rtl' && `${groupPrefix}-rtl`,
    componentTheme.className,
    props.class,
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
      checked={props.multiple
        ? ((selected as Value[]) || []).includes(option.value) : selected === option.value}
      disabled={props.disabled}
      onChange={checked => handleChange(checked, option)}
    >{#if typeof option.label === 'function'}{@render option.label()}{:else if typeof option.label !== 'boolean'}{option.label}{/if}</CheckableTag>
  {/each}
</div>
