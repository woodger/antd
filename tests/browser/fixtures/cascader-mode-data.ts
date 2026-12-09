export const cascaderModeOptions = [
  { value: 'north', label: 'North', children: [
    { value: 'east', label: 'East' }, { value: 'bay', label: 'Bay' }
  ] },
  { value: 'south', label: 'South', children: [
    { value: 'west', label: 'West' }, { value: 'port', label: 'Port' }
  ] }
];

export const cascaderModeDefault = ['north', 'east'];
export const cascaderModeProfiles = ['selected-path', 'no-path'] as const;
