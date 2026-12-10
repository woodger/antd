// Подбирает проверенные варианты запроса для трёх компонентов общих всплывающих панелей.
import { ellipsisRequestProfiles } from '../typography/typography-tooltip-request-host-driver.ts';

const names = [
  'escape-after-opening',
  'focus-forced-passive',
  'focus-forced-mount',
  'focus-forced-replace',
  'click-forced-replace',
  'focus-retained-passive',
  'focus-retained-mount',
  'focus-retained-replace',
  'focus-never-opened'
];

const families = ['Tooltip', 'Popover', 'Popconfirm'] as const;
type Profile = (typeof ellipsisRequestProfiles)[number] & { destroyed?: true };

const selected: Profile[] = ellipsisRequestProfiles.filter(profile => names.includes(profile.id));
const retained = selected.find(profile => profile.id === 'focus-retained-mount');
if (!retained) {
  throw new Error('Missing retained popup profile');
}
selected.push({ ...retained, id: 'focus-destroyed-mount', destroyed: true });

export const popupVisibilityHostProfiles = families.flatMap(family =>
  selected.map(profile => ({
    ...profile,
    family,
    id: family.toLowerCase() + '-' + profile.id
  })));
