<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Tour, type TourStepProps } from '@woodger/antd';
  import {
    tourRequestIds as ids, tourRequestProfiles
  } from '../tour/tour-request-host-driver';

  const id = new URLSearchParams(window.location.search).get('case');
  const sample = tourRequestProfiles.find(profile => profile.id === id);
  if (!sample) throw new Error('Missing Tour request profile ' + id);

  const profile = sample;
  const theme = { token: { motion: false } };
  // Устанавливает свойство value при создании поля, как JSX с defaultValue.
  const initialDraft = 'Initial draft';
  const moveLayers = profile.part !== 'panel';
  const movePanel = profile.part !== 'layers' && profile.part !== 'mixed';
  const events: (['close' | 'change', number] | ['finish' | 'button'])[] = $state([]);
  let open = $state(true);
  let mounted = $state(true);
  let current = $state(profile.current);
  let second = $state(false);
  let log = $state<HTMLOutputElement>();

  const steps: TourStepProps[] = Array.from({ length: profile.current === undefined ? 1 : 3 },
    (_, index) => ({
      title: 'Controlled step ' + index, target, description: draft,
      ...(profile.commitOn === 'button' ? { nextButtonProps: { onClick: clickButton } } : {})
    }));

  /** Держит одну цель подсветки для всех шагов, включая принятый переход. */
  function target() {
    return document.getElementById(ids.anchor);
  }

  /** Маска и якорь выбирают хост без аргумента, панель получает текущий якорь. */
  function lookup(anchor?: HTMLElement) {
    const document = anchor?.ownerDocument ?? window.document;
    const marker = anchor ? 'panel' : 'layer';
    return document.querySelector<HTMLElement>('[data-tour-request-' + marker + ']') ?? document.body;
  }

  /** Меняет DOM и принятое состояние в одном обновлении владельца. */
  function applyOwner(next?: number) {
    if (profile.sync) flushSync(commit);
    else commit();

    /** Содержит только изменения владельца, без обращений к Tour. */
    function commit() {
      if (profile.host === 'mount' || profile.host === 'replace') {
        second = log?.dataset.second === 'true';
      }
      if (profile.accept === 'step' && next !== undefined) current = next;
      if (profile.accept === 'close') open = false;
      if (profile.accept === 'unmount') mounted = false;
    }
  }

  /** Записывает индекс закрытия и выполняет предусмотренное сценарием обновление. */
  function close(index: number) {
    events.push(['close', index]);
    if (!profile.commitOn) applyOwner();
  }

  /** Отмечает завершение после запроса закрытия и может обновить контейнер. */
  function finish() {
    events.push(['finish']);
    if (profile.commitOn === 'finish') applyOwner();
  }

  /** Сохраняет предложенный индекс, даже если владелец удерживает текущий шаг. */
  function change(index: number) {
    events.push(['change', index]);
    if (!profile.commitOn) applyOwner(index);
  }

  /** Переносит хост после встроенных обработчиков Next или Finish. */
  function clickButton() {
    events.push(['button']);
    applyOwner();
  }
</script>

{#snippet draft()}
  <input aria-label="Tour request draft" value={initialDraft} />
{/snippet}

<section id={ids.fixture}>
  <ConfigProvider {theme}>
    <div style:margin="190px 260px">
      <button id={ids.anchor} type="button">Tour target</button>
      {#if mounted}
        <Tour {open} {current} {steps} defaultOpen={profile.defaultOpen}
          defaultCurrent={profile.defaultCurrent} getPopupContainer={lookup}
          onClose={profile.unobserved ? undefined : close} onFinish={finish} onChange={change} />
      {/if}
    </div>
  </ConfigProvider>
  {#if !second || profile.host !== 'replace'}
    <div id={ids.first} data-tour-request-host
      data-tour-request-layer={!moveLayers || !second ? '' : undefined}
      data-tour-request-panel={!movePanel || !second ? '' : undefined}></div>
  {/if}
  {#if second || profile.host === 'passive' || profile.part === 'mixed'}
    <div id={ids.second} data-tour-request-host
      data-tour-request-layer={moveLayers && second ? '' : undefined}
      data-tour-request-panel={movePanel && second ? '' : undefined}></div>
  {/if}
  <output id={ids.events} bind:this={log}>{JSON.stringify(events)}</output>
</section>
