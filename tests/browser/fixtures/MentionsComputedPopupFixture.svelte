<script lang="ts">
  import { ConfigProvider, Mentions, type MentionsPopupRenderer } from '@woodger/antd';
  import { mentionPopupOptions, mentionPopupResults } from '../mentions/mentions-computed-popup-driver';

  let result = $state<typeof mentionPopupResults[number]>('wrapped');
  let events = $state<string[][]>([]);
  const popupRender: MentionsPopupRenderer = {
    /** Returns the original menu, computed markup, or an intentionally empty result. */
    render(menu, { prefixCls, options, opened }) {
      if (result === 'wrapped') {
        const heading = opened ? members : opening;
        return [`${prefixCls} ${options.length}/`, [0, false, heading, null, menu]];
      }
      if (result === 'summary') {
        return [matches, [' ', options.length, null, false]];
      }

      return {
        zero: 0,
        null: null,
        undefined: undefined,
        false: false,
        true: true,
        'empty-string': '',
        'empty-array': [],
        original: menu
      }[result];
    }
  };
</script>

{#snippet members()}<strong>Members</strong>{/snippet}
{#snippet opening()}<strong>Opening</strong>{/snippet}
{#snippet matches()}<strong>Matches</strong>{/snippet}

<select aria-label="Mention result" bind:value={result}>
  {#each mentionPopupResults as result (result)}
    <option value={result}>{result}</option>
  {/each}
</select>
<ConfigProvider theme={{ token: { motion: false } }}>
  <Mentions aria-label="Computed mention" options={mentionPopupOptions} {popupRender}
    onChange={text => events.push(['change', text])}
    onSearch={(text, prefix) => events.push(['search', text, prefix])}
    onSelect={(option, prefix) => events.push(['select', option.value ?? '', prefix])} />
</ConfigProvider>
<output id="mention-computed-events">{JSON.stringify(events)}</output>
