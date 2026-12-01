export const width = 480
export const height = 276
const tile = 12
type Point = { x: number; y: number }
type Block = Point & { w: number; h: number; kind: 'pines' | 'shed' | 'wreck' }
const blocks: Block[] = [
  { x: 60, y: 36, w: 72, h: 48, kind: 'pines' },
  { x: 156, y: 60, w: 72, h: 48, kind: 'shed' },
  { x: 276, y: 36, w: 84, h: 36, kind: 'pines' },
  { x: 384, y: 72, w: 48, h: 48, kind: 'shed' },
  { x: 60, y: 144, w: 96, h: 36, kind: 'pines' },
  { x: 204, y: 156, w: 72, h: 36, kind: 'wreck' },
  { x: 324, y: 132, w: 36, h: 72, kind: 'pines' },
  { x: 120, y: 216, w: 72, h: 24, kind: 'pines' },
  { x: 384, y: 204, w: 48, h: 24, kind: 'wreck' },
]
const hideouts = [{ x: 60, y: 210 }, { x: 186, y: 126 }, { x: 294, y: 214 }, { x: 378, y: 147 }, { x: 250, y: 46 }]
export const keyPoint = { x: 252, y: 48 }
export const gate = { x: 447, y: 42 }
const patrol = [{ x: 282, y: 114 }, { x: 366, y: 90 }, { x: 438, y: 150 }, { x: 306, y: 226 }, { x: 186, y: 198 }, { x: 174, y: 126 }]
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const canWalk = ({ x, y }: Point) => x > 23 && x < 457 && y > 23 && y < 251 &&
  !blocks.some(b => x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 3 && y <= b.y + b.h + 3)

export function start() {
  return {
    will: { x: 42, y: 232 }, monster: { x: 282, y: 114 }, time: 0, patrol: 0,
    heading: { x: 1, y: 0 }, facing: 1, moving: false, key: false, hidden: false,
    active: false, outcome: '' as '' | 'caught' | 'escaped', threat: 'patrol' as 'patrol' | 'chase' | 'search',
    memory: 0, lastSeen: { x: 0, y: 0 }, route: [] as Point[], rethink: 0, hint: '',
  }
}
export type Game = ReturnType<typeof start>
export const nearCover = (g: Game) => hideouts.some(p => distance(p, g.will) < 15)

function clearLine(a: Point, b: Point) {
  return !blocks.some(block => {
    let enter = 0
    let leave = 1
    for (const [from, to, low, high] of [
      [a.x, b.x, block.x - 3, block.x + block.w + 3],
      [a.y, b.y, block.y - 3, block.y + block.h + 3],
    ]) {
      const delta = to - from
      if (delta === 0) {
        if (from < low || from > high) return false
        continue
      }
      const first = (low - from) / delta
      const second = (high - from) / delta
      enter = Math.max(enter, Math.min(first, second))
      leave = Math.min(leave, Math.max(first, second))
      if (enter > leave) return false
    }
    return true
  })
}

function path(a: Point, b: Point) {
  const cols = width / tile
  const rows = height / tile
  const cell = (p: Point) => Math.floor(p.x / tile) + Math.floor(p.y / tile) * cols
  const point = (i: number) => ({ x: (i % cols + .5) * tile, y: (Math.floor(i / cols) + .5) * tile })
  const from = cell(a), to = cell(b)
  const parents = new Int16Array(cols * rows).fill(-1)
  const queue = [from]
  parents[from] = from
  for (let cursor = 0; cursor < queue.length && parents[to] === -1; cursor++) {
    const i = queue[cursor]
    for (const next of [i - 1, i + 1, i - cols, i + cols]) {
      if (next < 0 || next >= parents.length || parents[next] !== -1 ||
        Math.abs(next % cols - i % cols) > 1 || !canWalk(point(next))) continue
      parents[next] = i
      queue.push(next)
    }
  }
  if (parents[to] === -1) return []
  const result = []
  for (let i = to; i !== from; i = parents[i]) result.push(point(i))
  if (result.length && !clearLine(a, result[result.length - 1])) result.push(point(from))
  return result.reverse()
}

export function interact(g: Game) {
  if (g.outcome) return
  g.active = true
  if (g.hidden) {
    g.hidden = false
    g.hint = ''
  } else if (distance(g.will, gate) < 21) {
    if (g.key) { g.outcome = 'escaped'; g.moving = false }
    else g.hint = 'The gate is locked. Find the key first.'
  } else if (nearCover(g)) {
    g.hidden = true
    g.hint = ''
  } else {
    g.hint = 'Move beside a blue hiding spot or the exit gate to interact.'
  }
}

export function step(g: Game, dt: number, dx: number, dy: number) {
  if (g.outcome) return
  g.time += dt
  if (dx || dy) g.active = true
  if (!g.active) return
  g.moving = Boolean(dx || dy) && !g.hidden
  if (g.moving) {
    g.hint = ''
    if (dx) g.facing = Math.sign(dx)
    const speed = 82 * dt / Math.hypot(dx, dy)
    const x = g.will.x + dx * speed
    const y = g.will.y + dy * speed
    if (canWalk({ x, y: g.will.y })) g.will.x = x
    if (canWalk({ x: g.will.x, y })) g.will.y = y
    if (!g.key && distance(g.will, keyPoint) < 11) g.key = true
  }
  const range = distance(g.will, g.monster)
  const facing = (g.will.x - g.monster.x) * g.heading.x + (g.will.y - g.monster.y) * g.heading.y
  if (!g.hidden && range < 11) {
    g.moving = false
    g.outcome = 'caught'
    return
  }
  const seesWill = !g.hidden && (range < 25 || (range < 83 && (g.threat === 'chase' || facing > range * .65))) && clearLine(g.monster, g.will)
  if (seesWill) {
    g.memory = 2.6
    g.lastSeen = { ...g.will }
  } else {
    g.memory = Math.max(0, g.memory - dt)
  }
  g.threat = seesWill ? 'chase' : g.memory > 0 ? 'search' : 'patrol'
  if (g.threat === 'patrol' && distance(g.monster, patrol[g.patrol]) < 6) g.patrol = (g.patrol + 1) % patrol.length
  const target = g.threat === 'patrol' ? patrol[g.patrol] : g.lastSeen
  g.rethink -= dt
  let next = target
  if (!clearLine(g.monster, target)) {
    if (g.rethink <= 0) {
      g.route = path(g.monster, target)
      g.rethink = .22
    }
    if (g.route[0] && distance(g.monster, g.route[0]) < 2) g.route.shift()
    next = g.route[0] ?? g.monster
  } else {
    g.rethink = 0
  }
  const remaining = distance(g.monster, next)
  if (remaining > 0) {
    const vx = (next.x - g.monster.x) / remaining
    const vy = (next.y - g.monster.y) / remaining
    const amount = Math.min(remaining, dt * (g.threat === 'chase' ? 98 : g.threat === 'search' ? 57 : 44))
    g.heading = { x: vx, y: vy }
    const candidate = { x: g.monster.x + vx * amount, y: g.monster.y + vy * amount }
    if (canWalk(candidate)) g.monster = candidate
    else g.rethink = 0
  }
}

function rand(i: number) {
  const n = Math.sin(i * 98.235 + 4.51) * 43758.5453
  return n - Math.floor(n)
}

export function painter(ctx: CanvasRenderingContext2D) {
  function rect(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x), Math.round(y), w, h)
  }
  function pixels(x: number, y: number, rows: string[], colors: Record<string, string>, flip = false) {
    rows.forEach((row, r) => [...row].forEach((pixel, c) => {
      if (colors[pixel]) rect(x + 2 * (flip ? row.length - c - 1 : c), y + 2 * r, 2, 2, colors[pixel])
    }))
  }
  function glow(x: number, y: number, radius: number, color: string) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius)
    light.addColorStop(0, color)
    light.addColorStop(1, '#0000')
    ctx.fillStyle = light
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }
  function pine(x: number, y: number, tint: boolean) {
    rect(x-12,y,26,5,'#151822')
    rect(x-3,y-9,6,12,'#372e36')
    rect(x-2,y-7,2,9,'#796058')
    pixels(x-13,y-31, [
      '......a......',
      '.....aba.....',
      '.....abca....',
      '....abbbca...',
      '....abccca...',
      '...abbbccca..',
      '..abdbbcccca.',
      '...abbbcccaa.',
      '..abdbbcccca.',
      '.abddbbccccca',
      '..abbbbcccaa.',
      '.abddbbbcccca',
      'abddbbbccccca',
      '.abbbcccccca.',
      '..aaaaaaaaa..',
    ], tint ? {a:'#231d2b',b:'#5c4a60',c:'#373044',d:'#897084'} :
      {a:'#17202b',b:'#3d5961',c:'#263b4b',d:'#6c8585'})
    rect(x-5,y-3,3,1,'#a18483')
  }
  function structure(b: Block) {
    if (b.kind === 'pines') {
      for (let x = b.x + 6; x < b.x + b.w; x += 13) {
        for (let y = b.y + 7; y < b.y + b.h; y += 12) pine(x + rand(x*y)*4, y, rand(x+y) > .45)
      }
      return
    }
    const {x,y,w,h} = b
    if (b.kind === 'wreck') {
      rect(x-2,y+5,w+4,h-6,'#171622')
      rect(x,y+4,w,h-8,'#5b424c')
      rect(x+7,y,w-14,h-2,'#7f5356')
      rect(x+11,y+3,w-22,7,'#99a5a3')
      rect(x+13,y+4,w-26,4,'#475967')
      rect(x+8,y+h-9,w-16,5,'#9b6561')
      rect(x+4,y+h-3,8,4,'#1c1a25')
      rect(x+w-12,y+h-3,8,4,'#1c1a25')
      rect(x+1,y+8,3,4,'#e0ad7b')
      rect(x+w-4,y+8,3,4,'#b64e65')
      return
    }
    rect(x-3,y+3,w+6,h,'#1b1621')
    rect(x,y,w,h,'#493340')
    rect(x+2,y+h-12,w-4,10,'#664652')
    rect(x+2,y+2,w-4,h-13,'#57424e')
    for(let i=5;i<h-13;i+=5) rect(x+3,y+i,w-6,1,'#302734')
    rect(x+3,y+2,w-6,2,'#7d545c')
    rect(x+w*.47,y+h-12,10,11,'#291e2c')
    rect(x+11,y+h-10,8,5,'#a86b64')
    rect(x+12,y+h-9,6,2,'#d69976')
    rect(x+w-14,y+4,6,9,'#302732')
    rect(x+2,y+1,w-4,3,'#a37978')
    for(let roofX=5;roofX<w-4;roofX+=9) {
      rect(x+roofX,y+4,1,h-18,'#7d5c67')
      rect(x+roofX+1,y+5,1,h-20,'#40333f')
    }
    rect(x+w-17,y-7,8,12,'#382d3b')
    rect(x+w-16,y-7,6,2,'#a17a7e')
    rect(x+9,y+h-12,13,9,'#30232f')
    rect(x+11,y+h-10,9,5,'#efba87')
    rect(x+15,y+h-10,1,5,'#77515a')
    rect(x+11,y+h-8,9,1,'#77515a')
    glow(x+15,y+h-6,26,'#d6a07635')
  }
  return (g: Game) => {
    rect(0,0,width,height,'#202431')
    glow(240,135,245,'#34596270')
    glow(449,39,110,'#a75b5355')
    for (let i=0;i<1100;i++) {
      const x=rand(i+42)*width, y=rand(i+1999)*height
      rect(x,y,2+i%4,1,i%3 ? '#82969b25' : '#b1837f38')
    }
    ctx.lineWidth = 13
    ctx.strokeStyle = '#a58b7940'
    ctx.beginPath()
    ctx.moveTo(20,236); ctx.lineTo(103,192); ctx.lineTo(175,194); ctx.lineTo(185,127)
    ctx.lineTo(264,124); ctx.lineTo(304,103); ctx.lineTo(366,103); ctx.lineTo(449,41)
    ctx.stroke()
    for(let x=12;x<width;x+=19) { pine(x,28, true); pine(x,275, false) }
    for(let y=46;y<height;y+=18) { pine(11,y,false); pine(472,y,true) }
    for(let i=0;i<16;i++) {
      const x=30+rand(i+500)*420, y=32+rand(i+600)*210
      ctx.strokeStyle='#652f4660'
      ctx.lineWidth=2
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(x+7,y-4)
      ctx.lineTo(x+16,y+3)
      ctx.lineTo(x+27,y-5)
      ctx.stroke()
    }
    for(let i=0;i<110;i++) {
      const x=27+rand(i+700)*426,y=29+rand(i+800)*218
      if(!canWalk({x,y})) continue
      if(i%4===0) {
        rect(x,y,6,3,'#373946')
        rect(x+1,y-1,4,2,'#77747d')
        rect(x+2,y-1,2,1,'#a09896')
      } else {
        rect(x,y,1,3,'#4b686b')
        rect(x-1,y-1,1,2,'#637a78')
        rect(x+2,y,1,2,'#637a78')
      }
    }
    blocks.forEach(structure)
    for (const p of hideouts) {
      glow(p.x,p.y,22,'#66afba53')
      rect(p.x-12,p.y-4,24,9,'#26333e')
      for(let i=0;i<7;i++) rect(p.x-11+i*3,p.y-5-i%3*2,2,8,'#536e77')
      for(let leaf=0;leaf<5;leaf++) {
        pixels(p.x-13+leaf*5,p.y-12+leaf%2*3,
          ['..h..','.hhc.','hhhcc','.hcc.','..c..'],
          {h:'#729e9f',c:'#3a616e'})
      }
      rect(p.x-5,p.y+5,10,1,'#a2d3c8')
    }
    glow(gate.x,gate.y,38,g.key ? '#a0e0cd88' : '#ea7f6f99')
    rect(gate.x-14,gate.y-22,28,25,'#382631')
    rect(gate.x-11,gate.y-19,22,19,g.key ? '#77b8ad' : '#ad5555')
    for(let i=-8;i<10;i+=4) rect(gate.x+i,gate.y-18,2,17,'#372b3d')
    rect(gate.x-14,gate.y-22,28,3,'#be7876')
    rect(gate.x-16,gate.y+2,32,2,g.key ? '#a9ded0' : '#e77f70')
    if (!g.key) {
      const y = keyPoint.y-7+Math.sin(g.time*5)*2
      glow(keyPoint.x,y,19,'#ffbc6366')
      pixels(keyPoint.x-7,y-4,['.gg....','g..gggg','.gg..g.'],{g:'#ffd184'})
    }
    for (let i=0;i<48;i++) {
      const x=(rand(i+3000)*width+g.time*(3+i%4))%width
      const y=(rand(i+4000)*height-g.time*2)%height
      rect(x,(y+height)%height,i%5===0?2:1,1,i%5===0?'#e0a59b95':'#d6abb36e')
    }
    const vignette = ctx.createRadialGradient(240,138,95,240,138,275)
    vignette.addColorStop(0,'#130e1900')
    vignette.addColorStop(1,'#100d17c0')
    ctx.fillStyle = vignette
    ctx.fillRect(0,0,width,height)
  }
}
