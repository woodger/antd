<script lang="ts">
  import { flushSync } from 'svelte';
  import { Mentions, type MentionsProps } from '@woodger/antd';

  const profile = new URLSearchParams(globalThis.location?.search).get('profile') ?? 'none';
  let revision = $state(0);
  const events = $state<(number | string | null)[][]>([]);
  const settings = $derived(collectSettings(revision));

  /** Supplies callbacks tied to the props for the current owner render. */
  function collectSettings(rendered: number): MentionsProps {
    /** Changes the owner synchronously from the specified part of the edit. */
    function update(entry: string, query: string) {
      if (!rendered && profile.startsWith(entry) && query === 'a') {
        flushSync(() => { revision = 1; });
      }
    }

    return {
      'aria-label': 'Search mentions',
      prefix: rendered ? '#' : '@',
      split: rendered ? ':' : ' ',
      options: rendered ? [{ value: 'adam', label: 'Adam' }] : [{ value: 'alice', label: 'Alice' }],
      onKeyUp(event) {
        events.push(['key', rendered, event.key]);
        update('key', event.key);
      },
      validateSearch(query, split) {
        events.push(['validate', rendered, query, split ?? null]);
        update('validate', query);
        return rendered === 0;
      },
      onSearch(query, prefix) { events.push(['search', rendered, query, prefix]); },
      onBlur() { events.push(['blur', rendered]); }
    };
  }
</script>

<section id="mentions-query-owner-fixture" data-revision={revision}>
  {#if revision === 0 || !profile.endsWith('remove')}
    <Mentions {...settings} />
  {/if}
  <output id="mentions-query-owner-events">{JSON.stringify(events)}</output>
</section>
