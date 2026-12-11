<script lang="ts">
  import { AutoComplete, ConfigProvider, Select, type SelectRef } from '@woodger/antd';
  import { scrollbarMode, scrollbarOptions, type ScrollbarMode }
    from '../select/select-scrollbar-visibility-driver';

  const query = new URLSearchParams(location.search);
  const family = query.get('family');
  const initial = query.get('initial');
  let mode = $state(scrollbarMode(initial === 'show' || initial === 'hide' ? initial : 'optional'));
  let instance = $state<SelectRef>();
  type Command = ScrollbarMode | 'default' | 'scroll-hidden' | 'scroll-optional';
  const commands: Command[] = ['show', 'hide', 'optional', 'default', 'scroll-hidden', 'scroll-optional'];

  function change(command: Command) {
    if (command === 'scroll-hidden' || command === 'scroll-optional') {
      instance?.scrollTo({ top: command === 'scroll-hidden' ? 120 : 200 });
    }
    else {
      mode = scrollbarMode(command);
    }
  }
</script>

<section id="select-scrollbar-visibility-fixture" style="margin:40px">
  {#each commands as command (command)}
    <button type="button" data-scrollbar-command={command} onclick={() => change(command)}>
      {command}
    </button>
  {/each}
  <ConfigProvider theme={{ hashed: false, token: { motion: false } }}>
    {#if family === 'select'}
      <Select bind:this={instance} open showSearch showScrollBar={mode} listHeight={96}
        options={scrollbarOptions} aria-label="Scroll visibility" style="width:320px" />
    {:else}
      <AutoComplete bind:this={instance} open showSearch showScrollBar={mode} listHeight={96}
        options={scrollbarOptions} aria-label="Scroll visibility" style="width:320px" />
    {/if}
  </ConfigProvider>
</section>
