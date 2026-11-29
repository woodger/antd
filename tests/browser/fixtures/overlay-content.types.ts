export type OverlayContentFamily = 'popover' | 'popconfirm' | 'avatar-group' | 'tooltip';

export interface OverlayContentProfile {
  name: string;
  family: OverlayContentFamily;
  variant: 'mixed' | 'empty' | 'empty-nodes' | 'zero' | 'body-only' | 'state';
  fresh?: boolean;
  forceRender?: boolean;
  unique?: boolean;
  mutate?: boolean;
}
