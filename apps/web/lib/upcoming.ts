// Prototypes are independent of the catalog until their first release.
export const upcomingVersion = '0.4.0';
export const prototypes = [
  {
    id: 'rally',
    name: 'Rally',
    about: 'The white hand on the right counts seconds. The red hands track elapsed seconds, minutes and hours.',
    radius: 276,
    pose: [141.5, 258, 341.4],
    day: 22,
    ticks: 1,
    control: 'stopwatch',
  },
  {
    id: 'graphite',
    name: 'Graphite',
    about:
      'A charcoal chronograph with raised numerals. Read elapsed minutes on the left, seconds below and 24-hour time on the right.',
    radius: 290,
    pose: [305, 60, 208],
    day: 18,
    ticks: 1,
    control: 'stopwatch',
  },
  {
    id: 'fairway',
    name: 'Fairway',
    about: 'Choose a hole to see its par and distance to the flag. The course and weather data are examples.',
    radius: 264,
    pose: [305, 60, 0],
    day: 1,
    ticks: 1,
    control: 'hole',
  },
  {
    id: 'dash',
    name: 'Dash',
    about: 'The yellow seconds hand takes six steps per second. A small window above six shows the date.',
    radius: 213,
    pose: [305, 60, 211],
    day: 15,
    ticks: 6,
  },
  {
    id: 'paper',
    name: 'Paper',
    about: 'Two red marks frame today’s date on the outer scale. A small dial at six counts the seconds.',
    radius: 332,
    pose: [306, 72, 0],
    day: 3,
    ticks: 6,
  },
  {
    id: 'depth',
    name: 'Depth',
    about: 'A broad arrow points to the minutes. The orange-tipped seconds hand takes seven steps per second.',
    radius: 302,
    pose: [304, 48, 221.8],
    day: 1,
    ticks: 7,
  },
] as const;

export type Prototype = (typeof prototypes)[number];
export type PreviewId = Prototype['id'];
