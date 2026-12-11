<script lang="ts">
  // Renders a controller confirmation on Modal's reserved layer.
  import { untrack } from 'svelte';
  import RenderContent from '../RenderContent.svelte';
  import Modal from './Modal.svelte';
  import ModalActionButton from './ModalActionButton.svelte';
  import ModalComputedFooter, { isModalFooterRenderer } from './ModalComputedFooter.svelte';
  import { defaultIconPrefix, prefixedIconClass } from '../icon/icon-prefix.engine';
  import { statusIcons } from '../icon/status-icons';
  import { provideConfig, useConfig, type ConfigContext } from '../config-provider/config-context';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { normalizeDialogMask } from '../dialog/dialog-interaction.engine';
  import type { ModalConfirmation, ModalConfirmationRuntime } from './modal-confirm.types';
  import type { ModalSemanticBody } from './modal-semantic.engine';

  let { confirmation, runtime }: {
    confirmation: ModalConfirmation;
    runtime: ModalConfirmationRuntime;
  } = $props();
  const owner = untrack(() => runtime);
  const id = untrack(() => confirmation.id);
  const generatedId = $props.id();
  const titleId = `ant-modal-confirm-title-${generatedId}`;
  const contentId = `ant-modal-confirm-content-${generatedId}`;
  const config = useConfig();
  const theme = useDesignTokenContext();
  const icons = {
    info: { name: 'info-circle-filled', option: 'infoIcon' },
    success: { name: 'check-circle-filled', option: 'successIcon' },
    error: { name: 'close-circle-filled', option: 'errorIcon' },
    warning: { name: 'exclamation-circle-filled', option: 'warningIcon' },
    confirm: { name: 'exclamation-circle-filled', option: 'warningIcon' }
  } as const;
  let options = $derived(confirmation.config);
  const zIndex = $derived(options.zIndex ?? theme.state.token.zIndexPopupBase + 1000);
  let componentPrefix = $derived(config.getPrefixCls('modal', options.prefixCls));
  let hasTitle = $derived(options.title !== undefined
    && options.title !== null && typeof options.title !== 'boolean' && options.title !== '');
  const panelRef = $derived(options.panelRef);
  const labelledBy = $derived(options.wrapProps?.['aria-labelledby']
    ?? (options.wrapProps?.['aria-label']?.trim() ? undefined : hasTitle ? titleId : contentId));
  const direction = $derived(options.direction ?? config.direction);
  const panelConfig: ConfigContext = Object.create(config, {
    direction: { get: () => direction }
  });
  provideConfig(panelConfig);
  const kind = $derived(confirmation.type ?? 'warning');
  const defaultIcon = $derived(icons[kind]);
  const glyphName = $derived(defaultIcon.name.replace('-filled', ''));
  const iconPrefix = $derived(config.iconPrefixCls);
  const glyphClass = $derived(prefixedIconClass(iconPrefix, glyphName));
  const icon = $derived(options.icon === undefined ? config.modal?.[defaultIcon.option] : options.icon);
  const hasIcon = $derived(icon !== null && typeof icon !== 'boolean');
  const runtimeStyles = useRuntimeStyles();
  const fallbackIcon = $derived(!runtimeStyles && iconPrefix !== defaultIconPrefix);
  const fallbackPlacement = $derived(hasTitle ? 'title' : 'body');
  const tone = $derived(kind === 'confirm' ? 'warning' : kind);
  let okCancel = $derived(options.okCancel ?? confirmation.type === 'confirm');
  // The controller runs afterClose when it cleans up the confirmation entry.
  const closable = $derived(typeof options.closable === 'object'
    ? { ...options.closable, afterClose: undefined } : options.closable ?? false);
  const autofocusButton = $derived.by(() => {
    const target = options.focusable?.autoFocusButton;
    return target === undefined ? 'ok' : target;
  });
  const visible = $derived(confirmation.open);
  // Modal передаёт отмену через onCancel, а видимость обновляет контроллер подтверждения.
  const keepOwnerVisibility = () => {};
  let body = $state<HTMLDivElement>();
  let panel = $state<HTMLDialogElement>();
  let previousAutofocus = untrack(() => autofocusButton);
  let mask = $derived.by(() => {
    const own = normalizeDialogMask(options.mask);
    return { ...own, closable: own.closable ?? false };
  });
  let okText = $derived(
    options.okText === undefined
      ? (!okCancel ? config.locale.justOkText : undefined) ?? config.locale.okText
      : options.okText
  );
  const cancelText = $derived(
    options.cancelText === undefined ? config.locale.cancelText : options.cancelText
  );

  $effect(() => {
    const target = autofocusButton;
    const open = visible;
    const changed = target !== previousAutofocus;
    previousAutofocus = target;
    if (!open || !changed || target === null) {
      return;
    }

    const wrapper = body;
    const view = wrapper?.ownerDocument.defaultView;
    if (!wrapper || !view) {
      return;
    }

    // After update, look for an available button in the new footer, including a custom snippet.
    const timer = view.setTimeout(() => {
      const owner = wrapper.closest('dialog[open]');
      if (!owner) {
        return;
      }
      const buttons = wrapper.querySelectorAll<HTMLElement>(
        `[data-ant-modal-action="${target}"]`
      );
      const button = [...buttons].find(candidate => candidate.closest('dialog') === owner
        && !candidate.matches(':disabled, [aria-disabled="true"]'));
      button?.focus({ preventScroll: true });
    }, 0);
    return () => view.clearTimeout(timer);
  });

  $effect(() => {
    const node = panel;
    const ref = panelRef;
    if (!node) {
      return;
    }

    // The rendered wrapper runs its lifecycle even if modalRender replaced the whole body.
    owner.mounted(id, node);
    if (ref) {
      untrack(() => ref(node));
      return () => ref(undefined);
    }
  });

  function afterOpenChange(open: boolean) {
    if (open) {
      options.afterOpenChange?.(true);
    }
  }
</script>

<style>
  :global(dialog.modal-confirm-dialog [data-ant-modal-body]) { padding: var(--ant-modal-confirm-body-padding); }

  /* Prebuilt CSS has the default icon selector. Supply the same layout for a custom namespace. */
  [data-ant-modal-icon-fallback] {
    display: inline-flex;
    align-items: center;
    flex: none;
    font-size: var(--ant-font-height);
    line-height: 0;
    margin-inline-end: var(--ant-modal-confirm-icon-margin-inline-end);
    color: var(--ant-modal-icon-fallback-color);
  }

  [data-ant-modal-icon-fallback='title'] {
    margin-top: calc((var(--ant-modal-title-font-size) * var(--ant-modal-title-line-height)
      - var(--ant-font-height)) / 2);
  }

  [data-ant-modal-icon-fallback] + [data-ant-modal-confirm-paragraph] {
    max-width: calc(100% - var(--ant-font-height) - var(--ant-margin-sm));
  }
</style>

{#snippet OkBtn()}
  <ModalActionButton
    inherited={config.modal?.okButtonProps}
    options={options.okButtonProps}
    type={options.okType ?? 'primary'}
    loading={confirmation.pendingOk}
    autofocus={autofocusButton === 'ok'}
    text={okText}
    part="ok"
    action={() => owner.act(id, true)}
  />
{/snippet}

{#snippet CancelBtn()}
  {#if okCancel}
    <ModalActionButton
      inherited={config.modal?.cancelButtonProps}
      options={options.cancelButtonProps}
      loading={confirmation.pendingCancel}
      autofocus={autofocusButton === 'cancel'}
      text={cancelText}
      part="cancel"
      action={() => owner.act(id, false)}
    />
  {/if}
{/snippet}

{#snippet footerButtons()}
  {@render CancelBtn()}{@render OkBtn()}
{/snippet}

{#snippet defaultFooter()}
  <div class={`${componentPrefix}-confirm-btns`}>
    {@render footerButtons()}
  </div>
{/snippet}

{#snippet confirmBody({ className, style }: ModalSemanticBody)}
  <div class={`${componentPrefix}-confirm-body-wrapper`} bind:this={body}>
    <div class={[
      `${componentPrefix}-confirm-body`,
      hasTitle && `${componentPrefix}-confirm-body-has-title`,
      !hasIcon && `${componentPrefix}-confirm-body-no-icon`
    ]}>
      {#if hasIcon}
        {#if icon === undefined}
          <span class={glyphClass} aria-hidden="true"
            data-ant-modal-icon-fallback={fallbackIcon ? fallbackPlacement : undefined}
            style:--ant-modal-icon-fallback-color={fallbackIcon ? `var(--ant-color-${tone})` : undefined}
          ><svg width="1em" height="1em" viewBox="64 64 896 896" fill="currentColor"
            fill-rule={glyphName === 'close-circle' ? 'evenodd' : undefined}
            data-icon={glyphName} focusable="false" aria-hidden="true"><path
              d={statusIcons[defaultIcon.name]}
            /></svg></span>
        {:else}
          <RenderContent value={icon} />
        {/if}
      {/if}
      <div data-ant-modal-confirm-paragraph class={`${componentPrefix}-confirm-paragraph`}>
        {#if hasTitle}<span id={titleId} class={`${componentPrefix}-confirm-title`}>
          <RenderContent value={options.title} />
        </span>{/if}
        <div id={contentId} class={[`${componentPrefix}-confirm-content`, className]} {style}>
          <RenderContent value={options.content} />
        </div>
      </div>
    </div>
    {#if options.footer === undefined}
      {@render defaultFooter()}
    {:else if typeof options.footer === 'function'}
      {@render options.footer(defaultFooter, { OkBtn, CancelBtn })}
    {:else if isModalFooterRenderer(options.footer)}
      <div class={`${componentPrefix}-confirm-btns`}>
        <ModalComputedFooter renderer={options.footer} original={footerButtons}
          buttons={{ OkBtn, CancelBtn }} retain={!visible && !options.forceRender} />
      </div>
    {:else}
      <RenderContent value={options.footer} />
    {/if}
  </div>
{/snippet}

<Modal
  prefixCls={componentPrefix}
  bind:open={() => confirmation.open, keepOwnerVisibility}
  title={options.title}
  width={options.width || 416}
  height={options.height}
  centered={options.centered}
  {zIndex}
  {closable}
  closeIcon={options.closeIcon}
  keyboard={options.keyboard}
  {mask}
  focusable={options.focusable}
  scrollLock={options.scrollLock}
  forceRender={options.forceRender ?? (isModalFooterRenderer(options.footer) ? false : undefined)}
  destroyOnHidden={options.destroyOnHidden}
  transitionName={options.transitionName}
  maskTransitionName={options.maskTransitionName}
  mousePosition={options.mousePosition}
  getContainer={options.getContainer}
  class={[
    'modal-confirm-dialog', `${componentPrefix}-confirm`,
    confirmation.type && `${componentPrefix}-confirm-${confirmation.type}`,
    direction === 'rtl' && `${componentPrefix}-confirm-rtl`, options.class
  ].filter(Boolean).join(' ')}
  style={options.style}
  rootClassName={options.rootClassName}
  rootStyle={options.rootStyle}
  wrapClassName={options.wrapClassName}
  classNames={options.classNames}
  styles={options.styles}
  wrapProps={options.wrapProps}
  bodyProps={options.bodyProps}
  maskProps={options.maskProps}
  modalRender={options.modalRender}
  bind:panelRef={panel}
  aria-labelledby={labelledBy}
  onCancel={() => owner.dismiss(id)}
  afterClose={() => owner.complete(id, true)}
  {afterOpenChange}
  footer={null}
  _renderSemanticContent={confirmBody}
/>
