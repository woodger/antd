<script lang="ts">
  import { flushSync } from 'svelte';
  import {
    ConfigProvider, Mentions, enUS, type MentionsPopupMenu, type MentionsOption
  } from '@woodger/antd';
  import { mentionRequestProfiles } from '../mentions/mentions-request-host-driver';

  const id = new URLSearchParams(window.location.search).get('case');
  const sample = mentionRequestProfiles.find(profile => profile.id === id);
  if (!sample) throw new Error('Missing Mentions request profile ' + id);

  const profile = sample;
  const theme = { token: { motion: false } };
  const alice: MentionsOption = { value: 'alice', label: 'Alice' };
  const beta: MentionsOption = { value: 'beta', label: 'Beta' };
  const options = [alice];
  if (!sample.single) options.push(beta);
  if (sample.action === 'scroll') {
    const remaining = Array.from({ length: 24 }, (_, index): MentionsOption => ({
      value: 'member-' + index,
      label: 'Member ' + index
    }));
    options.push(...remaining);
  }
  const ownerEvent = sample.ownerEvent ?? (sample.action === 'ArrowDown' ? 'keydown'
    : sample.action === 'input' ? 'change' : 'search');
  const initialDraft = 'initial draft';
  let value = $state('');
  let second = $state(false);
  let log = $state<HTMLOutputElement>();
  const events: string[][] = $state([]);

  /** Читает хост из DOM по тому же правилу для всех действий. */
  function lookup(this: unknown) {
    if (this !== undefined) throw new Error('Mentions binds the container getter to a receiver');
    return document.querySelector<HTMLElement>('[data-mention-target]') ?? document.body;
  }

  /** Принимает ввод начального префикса, чтобы проверить отклонение следующих правок. */
  function change(next: string) {
    if (profile.controlled && next === '@') value = next;
    publish('change', [next]);
  }

  /** Проверяет привязку обработчика к прокручиваемому списку. */
  function scroll(this: HTMLDivElement, event: UIEvent & { currentTarget: HTMLDivElement; }) {
    if (this !== event.currentTarget) throw new Error('Mentions loses the scroll receiver');
    publish('scroll', [String(event.currentTarget.scrollTop)]);
  }

  /** Записывает точное событие и при нужном действии меняет хост владельца. */
  function publish(entry: string, fields: string[]) {
    events.push([entry, ...fields]);
    if (log?.dataset.armed !== 'yes' || entry !== ownerEvent
      || profile.host !== 'mount' && profile.host !== 'replace') {
      return;
    }

    if (profile.sync) flushSync(selectSecondHost);
    else selectSecondHost();
  }

  /** Выбирает вторую ветку хоста, не меняя входные параметры Mentions. */
  function selectSecondHost() {
    second = true;
  }
</script>

{#snippet palette(menu: MentionsPopupMenu)}
  <input aria-label="Popup draft" value={initialDraft} />
  {@render menu()}
{/snippet}

<section id="mentions-request-host-fixture">
  <ConfigProvider {theme} locale={enUS}>
    <div style:margin="100px 230px" style:width="200px">
      <Mentions aria-label="Mentions field" {options} value={profile.controlled ? value : undefined}
        filterOption={false}
        popupRender={palette} getPopupContainer={lookup}
        onKeyDown={event => publish('keydown', [event.key])}
        onKeyUp={event => publish('keyup', [event.key])}
        onChange={change}
        onSearch={(query, prefix) => publish('search', [query, prefix])}
        onPopupScroll={scroll} />
    </div>
  </ConfigProvider>
  {#if !second || profile.host !== 'replace'}
    <div id="mention-first" data-mention-host data-mention-target={second ? undefined : ''}></div>
  {/if}
  {#if second || profile.host === 'passive'}
    <div id="mention-second" data-mention-host data-mention-target={second ? '' : undefined}></div>
  {/if}
  <output id="mention-log" bind:this={log}>{JSON.stringify(events)}</output>
</section>
