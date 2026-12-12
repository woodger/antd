<script lang="ts">
  // Хранит контекст темы в скрытом корне, откуда панель переносится в портал.
  import { untrack } from 'svelte';
  import '../styles.css';
  import ConfigProvider from '../config-provider/ConfigProvider.svelte';
  import ModalConfirmation from './ModalConfirmation.svelte';
  import { provideConfig, useConfig, type ConfigContext } from '../config-provider/config-context';
  import type { GlobalHolderRenderResult } from '../config-provider/config-provider-global';
  import type { ModalStaticOwner } from './modal-static.model.svelte.js';

  let { owner }: { owner: ModalStaticOwner; } = $props();
  const parent = useConfig();
  const base: ConfigContext = Object.create(parent, {
    locale: { get: () => owner.locale }
  });
  provideConfig(base);

  const holderRender = $derived(owner.holderRender);
  const renderedHolder = $derived.by(() => {
    if (!holderRender || typeof holderRender === 'function') {
      return undefined;
    }

    // Снимок меняет только очередь статического окна. Сниппеты сохраняют свою реактивность.
    const config = owner.renderedConfig;
    return untrack(() => holderRender.render(content, config));
  });

  /** Used when the confirmation supplies neither a container nor holderRender. */
  function defaultContainer() {
    return owner.document.body;
  }
</script>

{#snippet content()}
  <ModalConfirmation confirmation={owner.confirmation} runtime={owner.runtime} />
{/snippet}

{#snippet renderResult(result: GlobalHolderRenderResult)}
  {#if Array.isArray(result)}
    {#each result as part}
      {@render renderResult(part)}
    {/each}
  {:else if result && typeof result === 'object' && 'wrap' in result}
    {@render result.wrap(content)}
  {:else if typeof result === 'function'}
    {@render result()}
  {:else if typeof result !== 'boolean'}
    {result}
  {/if}
{/snippet}

<ConfigProvider
  prefixCls={owner.settings.prefixCls}
  iconPrefixCls={owner.settings.iconPrefixCls}
  theme={owner.settings.theme}
  getPopupContainer={defaultContainer}
>
  {#if typeof holderRender === 'function'}
    {@render holderRender(content)}
  {:else if holderRender}
    {@render renderResult(renderedHolder)}
  {:else}
    {@render content()}
  {/if}
</ConfigProvider>
