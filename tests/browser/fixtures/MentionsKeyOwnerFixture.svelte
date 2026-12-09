<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Mentions, type MentionsOption } from '@woodger/antd';

  type KeyEvent = ['press' | 'down', number] | ['change', number, string]
    | ['select', number, string | undefined, string];

  const query = new URLSearchParams(globalThis.location?.search);
  const update = query.get('update');
  const theme = { token: { motion: false } };
  let revision = $state(0);
  let mounted = $state(true);
  let events = $state<KeyEvent[]>([]);
  const options = $derived(revision ? [{ value: 'andrew', label: 'Andrew' }]
    : [{ value: 'alice', label: 'Alice' }]);

  /** Captures the revision each time the owner attaches listeners. */
  function listeners(rendered: number) {
    return {
      /** Removes the field from the first listener when Enter starts with a closed list. */
      press() {
        events.push(['press', rendered]);
        if (update === 'closed') {
          flushSync(() => {
            revision += 1;
            mounted = false;
          });
        }
      },
      /** Replaces the highlighted option and the listeners before the editor handles Enter. */
      down(event: KeyboardEvent) {
        if (event.key !== 'Enter') return;
        events.push(['down', rendered]);
        if (update === 'closed') return;
        if (update === 'cancel') event.preventDefault();
        flushSync(() => {
          revision += 1;
          if (update === 'remove') mounted = false;
        });
      },
      /** Records the edited text and the callback's revision. */
      change(text: string) {
        events.push(['change', rendered, text]);
      },
      /** Records which option Enter chose from the list. */
      select(option: MentionsOption, prefix: string) {
        events.push(['select', rendered, option.value, prefix]);
      }
    };
  }
</script>

<section id="mentions-key-owner-fixture" data-revision={revision}>
  <ConfigProvider {theme}>
    {#if mounted}
      {@const callbacks = listeners(revision)}
      <Mentions id="owner-mentions" {options} onKeyDown={callbacks.down}
        onPressEnter={callbacks.press} onChange={callbacks.change} onSelect={callbacks.select} />
    {/if}
  </ConfigProvider>
  <output id="mentions-key-owner-events">{JSON.stringify(events)}</output>
  <button type="button" onclick={() => { events = []; }}>Clear events</button>
</section>
