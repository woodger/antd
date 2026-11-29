import { readFileSync } from 'node:fs';
import type { captureColorPickerMotion } from '../browser/color-picker-motion-driver';

interface ColorPickerMotionReference {
  source: {
    version: string;
    revision: string;
    archiveSha256: string;
    bundle: string;
  };
  viewport: { width: number; height: number; };
  cases: {
    profile: string;
    ssr: { domFree: boolean; trigger: boolean; popup: boolean; draft: boolean; };
    frames: Awaited<ReturnType<typeof captureColorPickerMotion>>;
  }[];
}

// Keep the captured values intact. The projection uses the same shape for every frame.
const capture = new URL('./ant-design-color-picker-motion-reference.json', import.meta.url);
const json = readFileSync(capture, 'utf8');
export const colorPickerMotionReference: ColorPickerMotionReference = JSON.parse(json);
