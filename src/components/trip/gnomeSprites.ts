/* The gnomes, as pixel grids. One sheet per hat colour: stand, run A, run B, jump, chew. */

const BODY = [
  '....HH....',
  '...HHHH...',
  '...HHHH...',
  '..HHHHHH..',
  '.HHHHHHHH.',
  '..SESSES..',
  '..SSNNSS..',
]
const BEARD = ['.BBBBBBBB.', '.BBBBBBBB.', '..BBBBBB..', '.TTBBBBTT.', '.TTTTTTTT.', '..TTTTTT..']
const BEARD_CHEW = ['SSBBBBBBSS', '.SBBBBBBS.', '..BBBBBB..', '.TTBBBBTT.', '.TTTTTTTT.', '..TTTTTT..']
const LEGS = {
  stand: ['..OO..OO..', '..OO..OO..'],
  runA: ['..OO..OO..', '.OO....OO.'],
  runB: ['..OOOO....', '.OO..OO...'],
  jump: ['...OOOO...', '..OO..OO..'],
}

export const GNOME_W = 10
export const GNOME_H = 15
export const GNOME_SCALE = 3
export const HATS = ['#e63946', '#2a9d8f', '#f4a261', '#9d4edd', '#4cc9f0', '#80b918']
export type Frame = 0 | 1 | 2 | 3 | 4

const FRAMES: string[][] = [
  [...BODY, ...BEARD, ...LEGS.stand],
  [...BODY, ...BEARD, ...LEGS.runA],
  [...BODY, ...BEARD, ...LEGS.runB],
  [...BODY, ...BEARD, ...LEGS.jump],
  [...BODY, ...BEARD_CHEW, ...LEGS.stand],
]

const shade = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  const f = (v: number) => Math.round(v * 0.7)
  return `rgb(${f(n >> 16)} ${f((n >> 8) & 255)} ${f(n & 255)})`
}

const sheets = new Map<string, HTMLCanvasElement>()

export function gnomeSheet(hat: string) {
  let sheet = sheets.get(hat)
  if (sheet) return sheet
  sheet = document.createElement('canvas')
  sheet.width = GNOME_W * FRAMES.length
  sheet.height = GNOME_H
  const ctx = sheet.getContext('2d')!
  const colors: Record<string, string> = { H: hat, S: '#f1c9a5', E: '#1a1024', N: '#e8887a', B: '#f4f1ea', T: '#3a6ea5', O: '#5a3a1e' }
  FRAMES.forEach((rows, f) =>
    rows.forEach((row, y) =>
      [...row].forEach((c, x) => {
        if (c === '.') return
        // the lower half of the hat is a shade darker, to give it a fold
        ctx.fillStyle = c === 'H' && y > 2 ? shade(hat) : colors[c]
        ctx.fillRect(f * GNOME_W + x, y, 1, 1)
      }),
    ),
  )
  sheets.set(hat, sheet)
  return sheet
}
