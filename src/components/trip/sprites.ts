/* Pixel art for the easter egg, drawn in code so it needs no asset files. */

const MUSHROOM = [
  '.....KKKKKK.....',
  '...KKRRRRRRKK...',
  '..KRRRWWRRRRRK..',
  '.KRRWWWWRRRWWRK.',
  '.KRRRWWRRRRWWRK.',
  'KRRRRRRRRWWRRRRK',
  'KRWWRRRRRWWRRRRK',
  'KPRWWRRRRRRRRRPK',
  'KPPPPPPPPPPPPPPK',
  '.KKKKKKKKKKKKKK.',
  '.....KSSSSK.....',
  '.....KSSSDK.....',
  '....KSSSSSDK....',
  '....KSSSSSDK....',
  '...KKSSSSSDKK...',
  '...KKKKKKKKKK...',
]

/** 3x5 letters, just the ones the sign needs */
const FONT: Record<string, string[]> = {
  D: ['110', '101', '101', '101', '110'],
  O: ['111', '101', '101', '101', '111'],
  N: ['101', '111', '111', '111', '101'],
  T: ['111', '010', '010', '010', '010'],
  E: ['111', '100', '110', '100', '111'],
  A: ['010', '101', '111', '101', '101'],
}

const COLORS: Record<string, string> = {
  K: '#1a1024',
  R: '#ff3a6e',
  P: '#b01d4a',
  W: '#fff3e0',
  S: '#f4e3c1',
  D: '#cdb48c',
  F: '#fff3e0',
  B: '#efe3c2',
  L: '#b0123c',
  T: '#7a4b22',
}

const SIGN_W = 25
const SIGN_H = 23
const GAP = 2
const MUSH = 16
export const SPRITE_W = SIGN_W + GAP + MUSH
export const SPRITE_H = SIGN_H
export const SCALE = 2

type Grid = string[][]

function blank(): Grid {
  return Array.from({ length: SPRITE_H }, () => Array<string>(SPRITE_W).fill('.'))
}

function drawSign(g: Grid) {
  // board with outline
  for (let y = 0; y < 15; y++)
    for (let x = 0; x < SIGN_W; x++) g[y][x] = y === 0 || y === 14 || x === 0 || x === SIGN_W - 1 ? 'K' : 'B'
  // post
  for (let y = 15; y < SIGN_H; y++) for (const x of [11, 12, 13]) g[y][x] = y === 15 ? 'K' : 'T'
  const text = (word: string, top: number) => {
    const advance = (ch: string) => (ch === ' ' ? 2 : 4)
    let x = Math.floor((SIGN_W - ([...word].reduce((w, ch) => w + advance(ch), 0) - 1)) / 2)
    for (const ch of word) {
      FONT[ch]?.forEach((row, dy) => [...row].forEach((bit, dx) => bit === '1' && (g[top + dy][x + dx] = 'L')))
      x += advance(ch)
    }
  }
  text('DO NOT', 2)
  text('EAT', 8)
}

function drawMushroom(g: Grid, bitten: boolean) {
  const ox = SIGN_W + GAP
  const oy = SPRITE_H - MUSH
  MUSHROOM.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && (g[oy + y][ox + x] = c)))
  if (!bitten) return
  // a bite out of the upper right of the cap, edged in cream flesh
  const cx = ox + 13
  const cy = oy + 3
  const inside = (x: number, y: number) => (x - cx) ** 2 + (y - cy) ** 2 <= 3.4 ** 2
  const erased: [number, number][] = []
  for (let y = 0; y < SPRITE_H; y++)
    for (let x = ox; x < ox + MUSH; x++) if (inside(x, y) && g[y][x] !== '.') (g[y][x] = '.'), erased.push([x, y])
  for (const [x, y] of erased)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = g[y + dy]?.[x + dx]
      if (c && c !== '.' && c !== 'F' && !inside(x + dx, y + dy)) g[y + dy][x + dx] = 'F'
    }
}

function paint(g: Grid, tint?: string) {
  const canvas = document.createElement('canvas')
  canvas.width = SPRITE_W
  canvas.height = SPRITE_H
  const ctx = canvas.getContext('2d')!
  g.forEach((row, y) =>
    row.forEach((c, x) => {
      if (c === '.') return
      ctx.fillStyle = COLORS[c]
      ctx.fillRect(x, y, 1, 1)
    }),
  )
  if (tint) {
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = tint
    ctx.fillRect(0, 0, SPRITE_W, SPRITE_H)
  }
  return canvas.toDataURL()
}

export type Sprites = { base: string; red: string; cyan: string }

export function makeSprites(bitten: boolean): Sprites {
  const g = blank()
  drawSign(g)
  drawMushroom(g, bitten)
  return { base: paint(g), red: paint(g, '#ff0040'), cyan: paint(g, '#00e5ff') }
}
