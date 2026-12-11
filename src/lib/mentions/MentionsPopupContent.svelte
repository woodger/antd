<script lang="ts">
  // A custom panel retains the theme and locale while isolating the FormItem and SpaceCompact contexts.
  import RenderContent from '../RenderContent.svelte';
  import type { MentionsPopupMenu, MentionsPopupRenderInfo, MentionsProps } from './mentions.types';
  import { provideFormField } from '../form/form-context';
  import { provideFormItemStatus, useFormItemStatusContext } from '../form/form-item-status';
  import { provideFormFeedback } from '../form/form-feedback-context';
  import { provideCompact } from '../space/space-compact-context';

  let { popupRender, menu, info }: {
    popupRender: NonNullable<MentionsProps['popupRender']>;
    menu: MentionsPopupMenu;
    info: MentionsPopupRenderInfo;
  } = $props();
  provideFormField(undefined);
  provideFormFeedback({});
  provideFormItemStatus(Object.create(useFormItemStatusContext(), {
    status: { value: undefined }
  }));
  provideCompact(null);
</script>

{#if typeof popupRender === 'function'}
  {@render popupRender(menu, info)}
{:else}
  <RenderContent value={popupRender.render(menu, info)} />
{/if}
