<script lang="ts">
  import {
    ConfigProvider, Tag, enUS, CheckableTag, CheckableTagGroup, type CheckableTagValue
  } from '@woodger/antd';
  import type { TagRichContentProfile } from '../tag/tag-rich-content-driver';

  let { profile }: { profile: TagRichContentProfile } = $props();
  const theme = { token: { motion: false } };
  const classNames = { content: 'tag-rich-content-slot' };
  let changed = $state(false);
  let checked = $state(false);
  let groupValue = $state<CheckableTagValue[]>([1]);
  let events = $state<unknown[]>([]);

  const closeGraphic = $derived(['×', [closeMark, null, false, 0]]);
  const tagContext = $derived(profile.contextClose ? { closeIcon: closeGraphic } : undefined);
  const closable = $derived({ 'aria-label': 'Remove composed tag',
    ...(profile.contextClose ? {} : { closeIcon: closeGraphic }) });
  const queue = { value: 'a', label: ['Filter ', [groupLabel, false, 0]] };
  const number = { value: 1, label: [0, [' records', true]] };
  const options = $derived(changed ? [number, queue] : [queue, number]);

  /** Rejects the first close and records the owner state seen on each attempt. */
  function handleClose(event: MouseEvent) {
    events.push(['close', changed]);
    if (!changed) {
      event.preventDefault();
    }
  }
</script>

{#snippet tagLabel()}<strong data-tag-content-part="tag-label">{changed ? 'complete' : 'ready'}</strong>{/snippet}
{#snippet tagGraphic()}<i data-tag-content-part="tag-icon">{changed ? 'done' : 'pending'}</i>{/snippet}
{#snippet closeMark()}<em data-tag-content-part="close">{changed ? 'now' : 'later'}</em>{/snippet}
{#snippet checkIcon()}<i data-tag-content-part="check-icon">star</i>{/snippet}
{#snippet checkLabel()}<strong data-tag-content-part="check-label">{changed ? 'saved' : 'watch'}</strong>{/snippet}
{#snippet groupLabel()}<em data-tag-content-part="group-label">{changed ? 'revised' : 'queue'}</em>{/snippet}

<section id="tag-rich-fixture">
  <button type="button" id="tag-rich-update" onclick={() => { changed = true; }}>Update tag content</button>
  <ConfigProvider locale={enUS} direction={profile.direction} {theme}>
    <ConfigProvider tag={tagContext}>
      <Tag id="tag-rich-primary" {classNames} {closable}
        children={['Build ', [tagLabel, null, false, 0]]} icon={['#', [tagGraphic, true, 0]]}
        onClose={handleClose} onClick={() => events.push(['click'])} />
    </ConfigProvider>
    <CheckableTag id="tag-rich-checkable" {checked}
      children={['Task ', [checkLabel, false, 0]]} icon={profile.contextClose ? 0 : ['!', [checkIcon, 0]]}
      onChange={next => { checked = next; events.push(['checked', next]); }} />
    <CheckableTagGroup id="tag-rich-group" multiple value={groupValue} {options}
      onChange={next => { groupValue = next; events.push(['group', next]); }} />
    <div>
      <Tag data-tag-edge="zero" {classNames} icon={0} children={0} />
      <Tag data-tag-edge="empty-icon" {classNames} icon={[]} children="Empty icon" />
      <Tag data-tag-edge="empty-close" {classNames} closeIcon={[]} children="Empty close" />
      <Tag data-tag-edge="icon-only" {classNames} icon="+" />
    </div>
  </ConfigProvider>
  <output id="tag-rich-events">{JSON.stringify(events)}</output>
</section>
