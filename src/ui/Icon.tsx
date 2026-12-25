const star = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r}q${r * 0.18} ${r * 0.82} ${r} ${r}q${-r * 0.82} ${r * 0.18} ${-r} ${r}q${-r * 0.18} ${-r * 0.82} ${-r} ${-r}q${r * 0.82} ${-r * 0.18} ${r} ${-r}z`

/** Solid 24x24 glyphs. Holes use the even-odd rule. */
const PATHS = {
  coin: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM12 7.5l3.5 4.5-3.5 4.5L8.5 12z',
  wall: 'M3 3h4v3h3V3h4v3h3V3h4v7l-2 2v9h-5v-4a2 2 0 0 0-4 0v4H5v-9l-2-2z',
  shard: 'M12 1l6 8-6 14L6 9zM12 5v13l3.4-8.6z',
  build: 'M13.5 2.5l8 8-3 3-2.2-2.2L6.5 21a2.5 2.5 0 0 1-3.5-3.5l9.700-9.800-1.700-1.700L9 6.500C9.500 4 11.500 2.500 13.500 2.500z',
  guild: 'M12 1.500l9 3v7c0 5.500-3.800 9.300-9 11-5.200-1.700-9-5.500-9-11v-7zM12 6l-5 5.500h3V17h4v-5.500h3z',
  story: 'M2 4c3.500-1.300 7-1 9 1v15c-2-1.800-5.500-2.100-9-1zM22 4c-3.500-1.300-7-1-9 1v15c2-1.800 5.500-2.100 9-1z',
  astral: `${star(10, 13, 9)}${star(19, 5, 4)}`,
  gear: 'M10 1.500h4l.6 3 2 .9 2.600-1.700 2.800 2.800-1.700 2.600.9 2 3 .6v4l-3 .6-.9 2 1.700 2.600-2.800 2.800-2.600-1.700-2 .9-.6 3h-4l-.6-3-2-.9-2.600 1.700L2 20.900l1.700-2.600-.9-2-1.800-.6v-4l1.800-.6.9-2L2 6.500l2.800-2.800 2.600 1.700 2-.9zM12 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  pause: 'M5 3h5v18H5zM14 3h5v18h-5z',
  play: 'M6 2.500l15 9.500-15 9.500z',
  close: 'M5.500 2.500L12 9l6.500-6.500 3 3L15 12l6.500 6.500-3 3L12 15l-6.500 6.500-3-3L9 12 2.500 5.500z',
  repeat: 'M12 3a9 9 0 0 1 7 3.300L21.500 4v7.500H14l2.700-2.700A5.500 5.500 0 1 0 17.300 14h3.600A9 9 0 1 1 12 3z',
  skip: 'M3 3.500l8 8.500-8 8.500zM11 3.500l8 8.500-8 8.500zM18.500 3.500H22v17h-3.500z',
  lock: 'M6 10V7a6 6 0 0 1 12 0v3h2v12H4V10zM9 10h6V7a3 3 0 0 0-6 0z',
  up: 'M12 2l9 9h-5v5H8v-5H3zM8 18h8v4H8z',
  damage: 'M21.500 2.500l-1 5L10 18l1.500 1.500-2 2-3-3-3 3-1-1 3-3-3-3 2-2L6 14 16.500 3.500z',
  rate: 'M14 1L4 14h6l-2 9 11-14h-6.500z',
  range: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  check: 'M9.500 20L2 12.500l3.200-3.200 4.300 4.300L18.800 4.200 22 7.500z',
} as const
export type IconName = keyof typeof PATHS

export const Icon = ({ name, className = 'size-5' }: { name: IconName; className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 ${className}`}>
    <path d={PATHS[name]} fill="currentColor" fillRule="evenodd" />
  </svg>
)

/** An amount with its coin or shard; the unit is still read aloud. */
export const Cost = ({ value, unit = 'oro', className = '' }: { value: string; unit?: 'oro' | 'fragmentos'; className?: string }) => (
  <span className={`inline-flex items-center gap-1 whitespace-nowrap ${className}`}>
    <Icon name={unit === 'oro' ? 'coin' : 'shard'} className="size-4" />
    {value}
    <span className="sr-only"> {unit}</span>
  </span>
)
