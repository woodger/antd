<script lang="ts">
  import { untrack } from 'svelte';
  import OutlinedIcon from '../icon/OutlinedIcon.svelte';
  import RenderContent from '../RenderContent.svelte';
  import CollapsePanel from './CollapsePanel.svelte';
  import { useCollapse } from './collapse-context';
  import { useConfig } from '../config-provider/config-context';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { getCollapseTrigger } from './collapse.engine';
  import { collapseItemAttributes } from './collapse-events.engine';
  import type { CollapseItem, CollapseSemanticSlots } from './collapse.types';

  let {
    item,
    nativeElement = $bindable()
  }: {
    item: CollapseItem & { key: string };
    nativeElement?: HTMLDivElement;
  } = $props();
  const parent = useCollapse();
  const config = useConfig();
  const generatedId = $props.id();
  let prefix = $derived(parent?.prefix || 'ant-collapse');
  let direction = $derived(parent?.direction ?? config.direction);
  let mode = $derived(getCollapseTrigger(item, parent?.collapsible));
  let open = $derived(parent?.openKeys.includes(item.key) ?? false);
  const openAngle = $derived(direction === 'rtl' ? -90 : 90);
  let headingLevel = $derived(parent?.headingLevel ?? 3);
  let region = $derived(parent?.region ?? false);
  let rootDestroy = $derived(parent?.destroyOnHidden ?? false);
  let resolvedExpandIcon = $derived(parent?.expandIcon);
  let attributes = $derived(collapseItemAttributes(item));
  let itemRef = $derived(item.ref);
  let itemClasses = $derived.by(() => {
    const result: CollapseSemanticSlots = {};
    for (const slot of ['header', 'title', 'body', 'icon'] as const) {
      result[slot] = [parent?.classes[slot], item.classNames?.[slot]]
        .filter(Boolean).join(' ');
    }
    return result;
  });
  let itemStyles = $derived.by(() => {
    const result: CollapseSemanticSlots = {};
    for (const slot of ['header', 'title', 'body', 'icon'] as const) {
      result[slot] = inlineStyleText(parent?.styles[slot], item.styles?.[slot]);
    }
    return result;
  });
  let iconInfo = $derived(parent?.iconInfo(item, open, itemClasses, itemStyles));
  let icon = $derived.by(() => {
    const renderer = resolvedExpandIcon;
    // rc-collapse запрашивает результат даже для панели с showArrow=false.
    const value = renderer && typeof renderer !== 'function' && iconInfo
      ? renderer.render(iconInfo)
      : undefined;
    const visible = item.showArrow !== false
      && (!renderer || typeof renderer === 'function' || Boolean(value));

    if (value && typeof value === 'object' && 'tag' in value) {
      return { visible, element: value, content: undefined };
    }

    return { visible, element: undefined, content: value };
  });
  let triggerMode = $derived(mode === 'icon' && !icon.visible ? 'header' : mode);
  let authoredButton = $derived(icon.visible && icon.element?.tag === 'button'
    ? icon.element : undefined);
  let titleTrigger = $derived(triggerMode === 'header' && authoredButton?.attributes?.disabled === true);
  let triggerKind = $derived(!authoredButton ? 'header' : titleTrigger ? 'title' : 'icon');
  let headerButton = $state<HTMLButtonElement | null>();
  let arrowButton = $state<HTMLButtonElement | null>();
  let trigger = $derived(triggerKind === 'icon' ? arrowButton : headerButton);
  let previousTriggerKind: typeof triggerKind | undefined;
  let focusedTriggerBeforeChange: HTMLButtonElement | undefined;
  let headerId = $derived(itemId(item.key, 'header'));
  let panelId = $derived(itemId(item.key, 'panel'));
  let titleId = $derived(itemId(item.key, 'label'));
  let triggerId = $derived(triggerKind === 'icon' ? authoredButton?.attributes?.id ?? headerId : headerId);
  let triggerClass = $derived([
    'ant-collapse-trigger', triggerMode === 'icon' && 'ant-collapse-trigger-icon', itemClasses.header
  ]);
  let iconClass = $derived([`${prefix}-expand-icon`, itemClasses.icon]);

  $effect.pre(() => {
    const next = triggerKind;
    if (next === previousTriggerKind) {
      return;
    }

    // Старый вид переключателя определяет ещё подключённую к DOM кнопку до смены разметки.
    const previous = untrack(() => previousTriggerKind === 'icon' ? arrowButton : headerButton);
    focusedTriggerBeforeChange = previous && previous.ownerDocument.activeElement === previous
      ? previous : undefined;
    previousTriggerKind = next;
  });

  $effect(() => {
    const button = trigger;
    const previous = focusedTriggerBeforeChange;
    if (!button || !previous) {
      return;
    }

    focusedTriggerBeforeChange = undefined;
    const ownerDocument = button.ownerDocument;
    const focused = ownerDocument.activeElement;
    if (!button.disabled && (focused === previous || focused === ownerDocument.body)) {
      button.focus({ preventScroll: true });
    }
  });

  $effect(() => {
    const callback = itemRef;
    const node = nativeElement;
    if (!callback || !node) {
      return;
    }

    untrack(() => callback(node));
    return () => { untrack(() => callback(null)); };
  });

  function itemId(key: string, kind: 'header' | 'panel' | 'label') {
    return parent?.itemId(key, kind) ?? `ant-collapse-${generatedId}-${kind}`;
  }

  function handleToggle(event: MouseEvent) {
    if (parent) {
      parent.toggle(item.key, event, item);
    }
    else if (!event.defaultPrevented && mode !== 'disabled') item.onItemClick?.(item.key);
  }

  function handleArrowClick(event: MouseEvent & { currentTarget: HTMLButtonElement; }) {
    authoredButton?.attributes?.onclick?.call(event.currentTarget, event);
    if (!event.cancelBubble) {
      handleToggle(event);
    }
  }

  function handleAuthoredHeaderClick(event: MouseEvent) {
    const path = event.composedPath();
    const fromControl = (arrowButton && path.includes(arrowButton))
      || (headerButton && path.includes(headerButton));
    const fromIconArea = arrowButton && !arrowButton.disabled
      && event.target === arrowButton.parentElement;

    // Кнопки уже обработали click. Дополнительная область зависит от режима панели.
    if (!fromControl && (triggerMode === 'header' || triggerMode === 'icon' && fromIconArea)) {
      trigger?.focus({ preventScroll: true });
      handleToggle(event);
    }
  }
</script>

<style>
  :global([data-ant-collapse]) > [data-ant-collapse-part="item"] > [data-ant-collapse-part="header"] {
    padding: 0;
    align-items: center;
    cursor: default;
  }
  .ant-collapse-heading {
    flex: 1;
    min-width: 0;
    margin: 0;
    font: inherit;
    color: inherit;
  }
  .ant-collapse-trigger {
    display: flex;
    align-items: flex-start;
    width: 100%;
    min-width: 0;
    margin: 0;
    padding: var(--ant-collapse-toggle-padding);
    border: 0;
    border-radius: inherit;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: pointer;
  }
  .ant-collapse-trigger:disabled { cursor: not-allowed; }
  .ant-collapse-title-trigger {
    flex: 1;
    min-width: 0;
    padding: 0;
    border: 0;
    background: transparent;
    font: inherit;
    color: inherit;
    text-align: start;
    cursor: inherit;
  }
  .ant-collapse-trigger:focus-visible,
  .ant-collapse-title-trigger:focus-visible,
  button[data-ant-collapse-part="arrow"]:focus-visible {
    outline: var(--ant-line-width-focus) solid var(--ant-color-primary-border);
    outline-offset: -3px;
  }
  [data-ant-collapse-part="title"] {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  :global([data-ant-collapse]) > [data-ant-collapse-part="item"] > [data-ant-collapse-part="header"] [data-ant-collapse-part="icon"] { height: 1lh; }
  :global([data-ant-collapse][data-size="small"][data-placement="start"]) > [data-ant-collapse-part="item"] > [data-ant-collapse-part="header"] [data-ant-collapse-part="icon"] { margin-inline-start: calc(var(--ant-padding-sm) - var(--ant-padding-xs)); }
  :global([data-ant-collapse][data-size="large"][data-placement="start"]) > [data-ant-collapse-part="item"] > [data-ant-collapse-part="header"] [data-ant-collapse-part="icon"] { margin-inline-start: calc(var(--ant-padding-lg) - var(--ant-padding)); }
  .ant-collapse-trigger-icon {
    pointer-events: none;
    cursor: default;
  }
  .ant-collapse-trigger-icon [data-ant-collapse-part="icon"] {
    pointer-events: auto;
    cursor: pointer;
  }
  [data-ant-collapse-part="extra"] {
    flex: none;
    min-width: 0;
    max-width: 45%;
    margin-inline-end: var(--ant-collapse-extra-spacing);
    overflow-wrap: anywhere;
  }
  @media (prefers-reduced-motion: reduce) {
    :global([data-ant-collapse]) > [data-ant-collapse-part="item"] > [data-ant-collapse-part="header"],
    :global([data-ant-collapse]) > [data-ant-collapse-part="item"] >
      [data-ant-collapse-part="header"] :global([data-ant-collapse-part="arrow"]),
    :global([data-ant-collapse]) > [data-ant-collapse-part="item"] >
      [data-ant-collapse-part="header"] :global([data-ant-collapse-stock-arrow] > svg) {
      animation: none;
      transition: none;
    }
  }
</style>

<div {...attributes} bind:this={nativeElement} id={item.id} data-collapse-key={item.key} data-ant-collapse-part="item" class={[
  `${prefix}-item`, open && `${prefix}-item-active`,
  mode === 'disabled' && `${prefix}-item-disabled`, item.class
]} style={item.style == null ? undefined : inlineStyleText(item.style)}>
  <div data-ant-collapse-part="header" class={[
    item.headerClass, `${prefix}-header`, triggerMode === 'icon' && `${prefix}-collapsible-icon`
  ]}>
    <svelte:element this={`h${headingLevel}`} class="ant-collapse-heading">
      {#if authoredButton}
        {@const attributes = authoredButton.attributes}
        <span class={triggerClass} style={itemStyles.header || undefined} role="presentation"
          onclick={handleAuthoredHeaderClick}>
          <span class={iconClass} data-ant-collapse-part="icon" style={itemStyles.icon || undefined}>
            <button {...attributes} bind:this={arrowButton} type="button"
              id={titleTrigger ? attributes?.id : triggerId}
              data-collapse-trigger={titleTrigger ? undefined : item.key}
              data-ant-collapse-part="arrow" class={[attributes?.class, `${prefix}-arrow`]}
              style={inlineStyleText(attributes?.style) || undefined}
              aria-expanded={open} aria-controls={panelId}
              aria-labelledby={attributes?.['aria-labelledby']
                ?? (attributes?.['aria-label'] == null ? titleId : undefined)}
              disabled={mode === 'disabled' || attributes?.disabled} onclick={handleArrowClick}>
              <RenderContent value={authoredButton.children} />
            </button>
          </span>
          {#if titleTrigger}{@render nativeTrigger(true)}
          {:else}{@render title()}{/if}
        </span>
      {:else}{@render nativeTrigger(false)}{/if}
    </svelte:element>
    {#if item.extra !== undefined && item.extra !== null && typeof item.extra !== 'boolean'}
      <div class={`${prefix}-extra`} data-ant-collapse-part="extra">
        <RenderContent value={item.extra} /></div>{/if}
  </div>
  <CollapsePanel id={panelId} labelledBy={triggerId}
    itemKey={item.key} {open} {region} children={item.children} forceRender={item.forceRender}
    destroyOnHidden={item.destroyOnHidden ?? rootDestroy} {prefix}
    bodyClass={itemClasses.body} bodyStyle={itemStyles.body}
    motionConfig={parent?.motion} motionEnabled={parent?.motionEnabled} />
</div>

{#snippet title()}
  <span id={titleId} class={[`${prefix}-title`, itemClasses.title]}
    data-ant-collapse-part="title" style={itemStyles.title || undefined}>
    <RenderContent value={item.label} /></span>
{/snippet}

{#snippet nativeTrigger(titleOnly: boolean)}
  <button type="button" id={headerId} data-collapse-trigger={item.key} bind:this={headerButton}
    aria-expanded={open} aria-controls={panelId} disabled={mode === 'disabled'}
    class={titleOnly ? 'ant-collapse-title-trigger' : triggerClass}
    style={titleOnly ? undefined : itemStyles.header || undefined} onclick={handleToggle}>
    {#if !titleOnly && icon.visible}
      <span class={iconClass} data-ant-collapse-part="icon" style={itemStyles.icon || undefined}
        aria-hidden="true">{@render graphic()}</span>
    {/if}
    {@render title()}
  </button>
{/snippet}

{#snippet graphic()}
  {#if icon.element && icon.element.tag !== 'button'}
    {@const element = icon.element}
    {@const attributes = {
      class: [element.attributes?.class, `${prefix}-arrow`],
      style: inlineStyleText(element.attributes?.style) || undefined,
      'data-ant-collapse-part': 'arrow'
    }}
    {#if element.tag === 'svg'}
      <svg {...element.attributes} {...attributes}><RenderContent value={element.children} /></svg>
    {:else if element.tag === 'img'}
      <img {...element.attributes} alt={element.attributes?.alt ?? ''} {...attributes} />
    {:else}
      <svelte:element this={element.tag} {...element.attributes} {...attributes}>
        <RenderContent value={element.children} />
      </svelte:element>
    {/if}
  {:else if typeof resolvedExpandIcon === 'function' && iconInfo}
    <span class={`${prefix}-arrow`} data-ant-collapse-part="arrow">
      {@render resolvedExpandIcon(iconInfo)}</span>
  {:else if resolvedExpandIcon}
    <RenderContent value={icon.content} />
  {:else}
    <OutlinedIcon name="right" class={`${prefix}-arrow`} data-ant-collapse-part="arrow"
      data-ant-collapse-stock-arrow rotate={open ? openAngle : undefined} />
  {/if}
{/snippet}
