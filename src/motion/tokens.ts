export const MOTION_DURATIONS = {
  micro: 120,
  std: 240,
  emphasis: 380,
  reveal: 600,
} as const;

export const MOTION_EASINGS = {
  enter: 'cubic-bezier(0.22, 1, 0.36, 1)',
  micro: 'cubic-bezier(0.4, 0, 0.2, 1)',
} as const;
