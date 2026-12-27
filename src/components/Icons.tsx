const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const Down = () => <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v11M3.5 9 8 13.5 12.5 9" {...line} /></svg>;
export const Back = () => <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" {...line} /></svg>;
export const Undo = () => <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 9.2a5.2 5.2 0 1 0 1-4.4L2.8 6.3M2.8 2.6v3.7h3.7" {...line} /></svg>;
export const LinkIcon = () => <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M6.7 9.3 9.3 6.7M7.3 4.6 8.8 3a2.9 2.9 0 0 1 4.1 4.1l-1.5 1.6M8.7 11.4 7.2 13a2.9 2.9 0 0 1-4.1-4.1l1.5-1.6" {...line} /></svg>;
export const Mark = () => (
  <svg className="logo" viewBox="-2 0 72 48" aria-hidden="true" fill="currentColor">
    <g transform="skewX(-9) translate(6 0)"><path fillRule="evenodd" d="M0 2h16c13 0 22 9 22 22s-9 22-22 22H0zm11 10.500v23h5c6.500 0 10.500-4.500 10.500-11.500S22.500 12.500 16 12.500z" /><path d="M45 2h18v28c0 10.500-6.200 16-15.500 16-5.300 0-9.800-1.900-13-5.400l6.700-7.800c1.700 1.700 3.500 2.600 5.500 2.600 3.300 0 5.300-2 5.300-6V12.500h-7z" /></g>
  </svg>
);
