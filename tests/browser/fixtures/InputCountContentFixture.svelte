<script lang="ts">
  import { Input, Mentions, TextArea } from '@woodger/antd';
  import type { InputCountConfig, InputCountFormatter, InputCountInfo } from '@woodger/antd';

  let edits = $state<string[]>([]);
  const classNames = { count: 'composed-count' };
  const format: InputCountFormatter = () =>
    ['Count ', [false, null, 0], [': ', [summary, ' ', sample]], undefined];
  const count: InputCountConfig = { max: 4, strategy: value => Array.from(value).length, show: format };
  const mentionCount: InputCountConfig = { ...count, max: 5 };
</script>

{#snippet summary(info: InputCountInfo)}<strong>{info.count} / {info.maxLength}</strong>{/snippet}
{#snippet sample(info: InputCountInfo)}<span data-count-value={info.value}>units</span>{/snippet}

<form data-count-content>
  <Input aria-label="Input with composed count" name="input" defaultValue="😀x"
    maxLength={12} {classNames} showCount={{ formatter: format }}
    onChange={event => edits.push(`input:${event.target.value}`)} />
  <TextArea aria-label="TextArea with composed count" name="area" defaultValue="😀x"
    maxLength={12} {classNames} showCount={{ formatter: () => 'Fallback count' }} {count}
    onChange={event => edits.push(`area:${event.target.value}`)} />
  <Mentions aria-label="Mentions with composed count" name="mentions" defaultValue="😀z"
    maxLength={12} count={mentionCount} onChange={value => edits.push(`mentions:${value}`)} />
  <p data-count-edits>{edits.join('|')}</p>
</form>
