import { readFileSync } from 'node:fs';
import type {
  captureColorPickerHover, readColorPickerPopover
} from '../browser/color-picker-popover-metrics';

interface ColorPickerPopoverReference {
  source: { version: string; revision: string; archiveSha256: string; bundle: string; };
  viewport: { width: number; height: number; };
  appearance: {
    name: string;
    initial: ReturnType<typeof readColorPickerPopover>;
    updated?: ReturnType<typeof readColorPickerPopover>;
    ssr: { domFree: boolean; trigger: boolean; popup: boolean; tooltip: boolean; };
    editor?: { value: string; selection: (number | null)[]; focused: boolean; };
    samePopup?: boolean;
    sameEditor?: boolean;
  }[];
  hover: { name: string; frames: Awaited<ReturnType<typeof captureColorPickerHover>>; }[];
}

// A uniform frame type keeps the raw browser capture independent of TypeScript's JSON unions.
const capture = new URL('./ant-design-color-picker-popover-reference.json', import.meta.url);
export const colorPickerPopoverReference: ColorPickerPopoverReference = JSON.parse(readFileSync(capture, 'utf8'));
