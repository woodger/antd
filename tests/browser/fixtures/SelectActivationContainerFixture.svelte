<script lang="ts">
  import { AutoComplete, ConfigProvider, Select, enUS } from '@woodger/antd';
  import { activationOptions, activationProfiles } from '../select-activation-container';

  const params = new URLSearchParams(location.search);
  const profile = activationProfiles.find(item => item.id === params.get('sample'));
  if (!profile) throw new Error('Missing Select activation profile');

  const options = activationOptions(profile);
  const theme = { token: { motion: false } };
  const events = $state<unknown[][]>([]);
  let mounted = $state(false);
  const props = {
    id: 'activation-editor', options, style: 'width:228px',
    classNames: { popup: { root: 'activation-container-panel' } },
    virtual: Boolean(profile.virtual),
    listHeight: profile.virtual ? 96 : undefined,
    getPopupContainer: profile.provider ? undefined : lookup,
    onActive: profile.noListener ? undefined : onActive
  };

  /** Читает хост из DOM, к которому относится переданный триггер. */
  function lookup(anchor?: HTMLElement) {
    if (!anchor) throw new Error('Missing popup activation anchor');
    const doc = anchor.ownerDocument;
    return doc.querySelector<HTMLElement>('[data-activation-current]')
      ?? doc.querySelector<HTMLElement>('[data-activation-target]') ?? doc.body;
  }

  /** Добавляет или заменяет хост только в ответ на первый подготовленный onActive. */
  function onActive(value: string | null) {
    events.push(['active', value]);
    const root = document.getElementById('select-activation-container-fixture');
    if (!root?.hasAttribute('data-activation-armed')) return;
    root.removeAttribute('data-activation-armed');
    mounted = true;
  }
</script>

<section id="select-activation-container-fixture" style:margin="100px">
  <ConfigProvider {theme} locale={enUS} getPopupContainer={profile.provider ? lookup : undefined}>
    {#if profile.target !== 'replaced' || !mounted}
      <div id="activation-host-one" data-activation-host data-activation-target></div>
    {/if}
    {#if profile.family === 'AutoComplete'}
      <AutoComplete {...props} showSearch={{ filterOption: true }} backfill={profile.backfill}
        onChange={value => events.push(['change', value])} />
    {:else}
      <Select {...props} mode={profile.mode} defaultActiveFirstOption={!profile.neutral}
        showSearch={{ autoClearSearchValue: false }} onChange={value => events.push(['change', value])} />
    {/if}
    {#if profile.target === 'existing' || mounted}
      <div id="activation-host-two" data-activation-host data-activation-current={mounted || undefined}></div>
    {/if}
    <output id="activation-events">{JSON.stringify(events)}</output>
  </ConfigProvider>
</section>
