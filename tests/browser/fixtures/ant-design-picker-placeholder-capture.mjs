// Records native placeholder attributes of the official React components.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { pickerPlaceholderCases } from './picker-placeholder-cases.ts';

const { version, revision, locale, timeZone } = antDesignReactReference;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const page = await browser.newPage({ locale, timezoneId: timeZone });
  await page.setContent('<!doctype html><html lang="en"><body></body></html>');
  for (const content of loadAntDesignReactScripts()) {
    await page.addScriptTag({ content });
  }
  assert.equal(await page.evaluate(() => window.antd.version), version);

  const cases = [];
  for (const sample of pickerPlaceholderCases) {
    const captured = await page.evaluate(sample => {
      const { antd, React, ReactDOM } = window;
      const { DatePicker, TimePicker } = antd;
      const components = {
        date: DatePicker,
        range: DatePicker.RangePicker,
        time: TimePicker,
        'time-range': TimePicker.RangePicker
      };
      const host = document.createElement('div');
      document.body.append(host);
      const root = ReactDOM.createRoot(host);

      /** Reads the attributes after applying each locale to the same React root. */
      function read(locale) {
        const element = React.createElement(components[sample.component], {
          picker: sample.picker, locale,
          placeholder: sample.rangePlaceholder ?? sample.placeholder
        });
        ReactDOM.flushSync(() => root.render(element));
        const fields = host.querySelectorAll('input');
        return Array.from(fields, input => input.getAttribute('placeholder'));
      }

      const initial = read(sample.locale);
      const update = sample.updatedLocale ? read(sample.updatedLocale) : undefined;
      root.unmount();
      host.remove();
      return { id: sample.id, initial, update };
    }, sample);
    cases.push(captured);
  }
  writeFileSync(process.argv[2], JSON.stringify({ version, revision, cases }, null, 2) + '\n');
  console.log(`Captured ${cases.length} picker placeholder profiles.`);
}
finally {
  await browser.close();
}
