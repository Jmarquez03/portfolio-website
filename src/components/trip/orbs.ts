export type OrbId = 'work' | 'projects' | 'about' | 'contact' | 'return'
export const ORBS: { id: OrbId; label: string; color: string }[] = [
  { id: 'work', label: 'Work', color: '#ffb454' },
  { id: 'projects', label: 'Projects', color: '#5ad1ff' },
  { id: 'about', label: 'About', color: '#ff7ab6' },
  { id: 'contact', label: 'Contact', color: '#9dff8a' },
  { id: 'return', label: 'Return', color: '#c9a7ff' },
]
