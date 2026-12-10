<script lang="ts">
  import { flushSync } from 'svelte';
  import { AutoComplete, Cascader, ConfigProvider, Select, TreeSelect, enUS } from '@woodger/antd';
  import {
    choiceVisibilityIds as ids, choiceVisibilityPanelClass, choiceVisibilityProfiles
  } from '../popup/choice-visibility-host-driver';

  const id = new URLSearchParams(window.location.search).get('profile');
  const sample = choiceVisibilityProfiles.find(profile => profile.id === id);
  if (!sample) throw new Error('Missing choice visibility profile ' + id);

  const profile = sample;
  const options = ['Alpha', 'Beta'].map(value => ({ value, label: value, title: value, key: value }));
  const theme = { token: { motion: false } };
  const props = {
    classNames: { popup: { root: choiceVisibilityPanelClass } },
    style: 'width:220px',
    getPopupContainer: profile.provider ? undefined : lookup,
    onOpenChange: request
  };
  const requests: boolean[] = $state([]);
  let open = $state(profile.phase === 'initial' || profile.phase === 'retained');
  let second = $state(false);
  let mounted = $state(true);

  /** Читает текущую метку, сохраняя стабильную ссылку на getter. */
  function lookup(anchor?: HTMLElement) {
    if (!anchor) throw new Error('Missing choice visibility trigger');

    const doc = anchor.ownerDocument;
    const host = doc.querySelector<HTMLElement>('[data-choice-visibility-target]') ?? doc.body;
    const trace = doc.getElementById(ids.lookup);
    const current = trace?.textContent;
    const id = host.id || 'body';
    if (trace && current?.split(' ').at(-1) !== id) {
      trace.textContent = current ? `${current} ${id}` : id;
    }
    return host;
  }

  /** Моделирует асинхронное обновление владельца и синхронную замену ветки. */
  function request(next: boolean) {
    requests.push(next);
    if (profile.mode === 'mount' || profile.mode === 'accept') second = !second;
    if (profile.mode === 'replace') flushSync(() => { second = !second; });
    if (profile.mode === 'accept') open = next;
    if (profile.mode === 'unmount') flushSync(() => { mounted = false; });
  }
</script>

<section id="choice-visibility-host-fixture" style:margin="140px 215px">
  <ConfigProvider {theme} locale={enUS} getPopupContainer={profile.provider ? lookup : undefined}>
    {#if profile.mode !== 'replace' || !second}
      <div id={ids.first} data-choice-visibility-target={second ? undefined : ''}></div>
    {/if}
    <button id={ids.open} type="button" onclick={() => open = true}>Apply open</button>
    <button id={ids.close} type="button" onclick={() => open = false}>Apply close</button>
    <button id={ids.outside} type="button">Outside</button>
    {#if mounted}
      {#if profile.family === 'AutoComplete'}
        <AutoComplete {...props} {options} {open} />
      {:else if profile.family === 'TreeSelect'}
        <TreeSelect {...props} treeData={options} {open} />
      {:else if profile.family === 'Cascader'}
        <Cascader {...props} {options} {open} />
      {:else}
        <Select {...props} {options} bind:open={() => open, () => {}}
          popupRender={profile.custom ? menu => menu : undefined} />
      {/if}
    {/if}
    {#if second || profile.mode === 'passive'}
      <div id={ids.second} data-choice-visibility-target={second ? '' : undefined}></div>
    {/if}
    <output id={ids.events}>{JSON.stringify(requests)}</output>
    <output hidden id={ids.lookup}></output>
  </ConfigProvider>
</section>
