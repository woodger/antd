<script lang="ts">
  import type { Snippet } from 'svelte';
  import {
    ConfigProvider, Modal, type GlobalHolderRenderer, type ModalStaticConfig, type ModalStaticHandle
  } from '@woodger/antd';

  const scopedLocale = { locale: 'en', Modal: { okText: 'Scoped OK', cancelText: 'Scoped Cancel' } };
  const scopedTheme = { token: { colorBgElevated: '#dbedf2', colorPrimary: '#9e205f' } };
  const trace = $state<(string | number | boolean | null)[][]>([]);
  let revision = $state(0);
  let first: ModalStaticHandle;
  let omitted: ModalStaticHandle;
  let dropped: ModalStaticHandle;
  let abandoned: ModalStaticHandle;
  let finish: () => void;

  const initial: GlobalHolderRenderer = {
    render(_content, config) {
      record('first', config);
      return [[false, 0], { wrap: scoped }];
    }
  };
  const replacement: GlobalHolderRenderer = {
    render(content, config) {
      record('replacement', config);
      if (config.title === 'Omitted') {
        return null;
      }
      if (config.title === 'Zero') {
        return 0;
      }
      if (config.title === 'Drop on close' && !config.open) {
        return false;
      }

      return content;
    }
  };

  /** Записывает один вызов на снимок настроек, включая значение из замыкания. */
  function record(name: string, config: Readonly<ModalStaticConfig>) {
    const title = typeof config.title === 'string' ? config.title : null;
    trace.push(['render', name, config.type ?? null, title, config.open ?? null, revision]);
  }

  /** Помечает события каждой панели, включая закрытие до первого показа. */
  function options(name: string, title: string): ModalStaticConfig {
    return {
      title,
      content: 'Body',
      transitionName: '',
      maskTransitionName: '',
      afterClose: () => { trace.push(['afterClose', name]); },
      afterOpenChange: open => { trace.push(['visible', name, open]); },
      onCancel: () => { trace.push(['cancel', name]); }
    };
  }

  /** Переключает общий провайдер до того, как первая панель получит запланированный рендер. */
  function start() {
    ConfigProvider.config({
      prefixCls: 'early', holderRender: initial, theme: { token: { motion: false } }
    });
    first = Modal.confirm({
      ...options('first', 'Initial'),
      onOk() {
        trace.push(['ok']);
        return new Promise<void>(resolve => { finish = resolve; });
      }
    });
    first.update({ title: 'Discarded' });
    first.update({ title: 'Coalesced' });
    ConfigProvider.config({
      prefixCls: 'late', iconPrefixCls: 'late-icons', holderRender: replacement
    });
    trace.push(['same task', trace.length, document.querySelectorAll('dialog[open]').length]);
  }

  /** Меняет захваченное значение без запроса рендера статической панели. */
  function revise() {
    revision++;
    trace.push(['revision', revision]);
  }

  /** Закрывает вызов в том же стеке, в котором он был создан. */
  function abandon() {
    abandoned = Modal.error(options('abandoned', 'Abandoned'));
    abandoned.destroy();
  }

  /** Проверяет, что скрытые закрытые вызовы больше не возобновляются по старому handle. */
  function revive() {
    omitted.update({ title: 'Unexpected omission', open: true });
    dropped.update({ title: 'Unexpected drop', open: true });
    abandoned.update({ title: 'Unexpected abandoned', open: true });
  }
</script>

{#snippet scoped(content: Snippet)}
  <ConfigProvider direction="rtl" locale={scopedLocale} theme={scopedTheme}>
    {@render content()}
  </ConfigProvider>
{/snippet}

<button type="button" id="holder-start" onclick={start}>Open</button>
<button type="button" id="holder-revise" onclick={revise}>Revise outside modal</button>
<button type="button" id="holder-rename" onclick={() => first.update({ title: 'Renamed' })}>
  Rename
</button>
<button type="button" id="holder-release" onclick={() => finish()}>Resolve OK</button>
<button type="button" id="holder-omit" onclick={() => {
  omitted = Modal.info(options('omitted', 'Omitted'));
}}>Omit dialog</button>
<button type="button" id="holder-zero" onclick={() => omitted.update({ title: 'Zero' })}>
  Render zero
</button>
<button type="button" id="holder-show" onclick={() => omitted.update({ title: 'Restored' })}>
  Render dialog
</button>
<button type="button" id="holder-hide" onclick={() => omitted.update({ title: 'Omitted' })}>
  Remove dialog
</button>
<button type="button" id="holder-destroy" onclick={() => omitted.destroy()}>Destroy omitted</button>
<button type="button" id="holder-drop" onclick={() => {
  dropped = Modal.warning(options('dropped', 'Drop on close'));
}}>Open conditional</button>
<button type="button" id="holder-drop-close" onclick={() => dropped.destroy()}>Close conditional</button>
<button type="button" id="holder-abandon" onclick={abandon}>Abandon</button>
<button type="button" id="holder-keyboard" onclick={() => Modal.info(options('keyboard', 'Keyboard'))}>
  Open for Escape
</button>
<button type="button" id="holder-revive" onclick={revive}>Try closed handles</button>
<output id="holder-trace" hidden>{JSON.stringify(trace)}</output>
