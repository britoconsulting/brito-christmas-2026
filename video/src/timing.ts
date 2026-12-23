/** Single source of truth for the film's timeline. Seconds unless noted. */
export const FPS = 30;
export const T = {
  crack: 0.9, // wax seal breaks
  flap: 1.6,
  dive: 3.0,
  village: 5.2, // verse 1 downbeat
  tree: 14.4,
  message: 21.9,
  finale: 29.8, // verse 3 downbeat
  end: 44,
};
export const DURATION = Math.round(T.end * FPS);
