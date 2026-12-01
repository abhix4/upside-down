import Phaser from 'phaser'
import { height, width, painter, step, nearCover, gate, type Game } from './game'

const animations = [
  { key: 'willwalk', file: 'will-walk', fps: 8 },
  { key: 'willidle', file: 'will-idle', fps: 3 },
  { key: 'willhide', file: 'will-hide', fps: 3 },
  { key: 'demonwalk', file: 'demogorgon-walk', fps: 6 },
  { key: 'demonidle', file: 'demogorgon-idle', fps: 3 },
  { key: 'demonsearch', file: 'demogorgon-search', fps: 4 },
]

export function launch(parent: HTMLElement, state: () => Game, input: Set<string>, publish: () => void) {
  class Woods extends Phaser.Scene {
    terrain!: Phaser.Textures.CanvasTexture
    renderTerrain!: ReturnType<typeof painter>
    kid!: Phaser.GameObjects.Sprite
    beast!: Phaser.GameObjects.Sprite
    vision!: Phaser.GameObjects.Graphics
    label!: Phaser.GameObjects.Text
    shadows!: Phaser.GameObjects.Graphics
    lastThreat = ''
    lastKey = false

    preload() {
      for (const animation of animations) {
        this.load.spritesheet(animation.key, '/sprites/' + animation.file + '.png',
          { frameWidth: 128, frameHeight: 128 })
      }
    }

    create() {
      this.terrain = this.textures.createCanvas('forest', width, height)!
      this.renderTerrain = painter(this.terrain.context)
      this.add.image(0, 0, 'forest').setOrigin(0)
      for (const animation of animations) {
        this.anims.create({
          key: animation.key,
          frames: this.anims.generateFrameNumbers(animation.key, { start: 0, end: 3 }),
          frameRate: animation.fps,
          repeat: -1,
        })
      }
      this.shadows = this.add.graphics()
      this.vision = this.add.graphics()
      this.kid = this.add.sprite(0,0,'willidle', 0).setOrigin(.5, .875).setScale(.34)
      this.beast = this.add.sprite(0,0,'demonidle', 0).setOrigin(.5, .875).setScale(.48)
      this.beast.play('demonidle')
      this.label = this.add.text(0,0,'', {fontFamily:'monospace',fontSize:'9px',color:'#e6ece3',backgroundColor:'#1d1d2be0',padding:{x:4,y:3}}).setOrigin(.5,1)
      this.game.canvas.setAttribute('aria-label','Will hiding from the Demogorgon in the Upside Down forest')
      this.events.once('shutdown',()=>input.clear())
    }

    update(_time: number, delta: number) {
      const g = state()
      const previousWill = { ...g.will }
      const previousMonster = { ...g.monster }
      step(g,Math.min(delta/1000,.04),Number(input.has('right'))-Number(input.has('left')),Number(input.has('down'))-Number(input.has('up')))
      this.renderTerrain(g)
      this.terrain.refresh()
      this.kid.setPosition(Math.round(g.will.x),Math.round(g.will.y)).setFlipX(g.facing<0).setAlpha(g.hidden?.4:1)
      this.beast.setPosition(Math.round(g.monster.x),Math.round(g.monster.y)).setFlipX(g.heading.x<0)
      const willMoving = Math.hypot(g.will.x - previousWill.x, g.will.y - previousWill.y) > .01
      const monsterMoving = Math.hypot(g.monster.x - previousMonster.x, g.monster.y - previousMonster.y) > .01
      this.kid.play(g.hidden ? 'willhide' : willMoving ? 'willwalk' : 'willidle', true)
      this.beast.play(monsterMoving ? 'demonwalk' : g.threat === 'search' ? 'demonsearch' : 'demonidle', true)
      this.kid.setDepth(g.will.y + 10)
      this.beast.setDepth(g.monster.y + 10)
      if (g.outcome) {
        this.kid.anims.pause()
        this.beast.anims.pause()
      } else {
        this.kid.anims.resume()
        this.beast.anims.resume()
      }
      this.shadows.clear().fillStyle(0x100d19,.6)
      this.shadows.fillEllipse(g.will.x,g.will.y,18,6)
      this.shadows.fillEllipse(g.monster.x,g.monster.y,24,7)
      this.vision.clear()
      if(!g.outcome){
        const angle=Math.atan2(g.heading.y,g.heading.x)
        this.vision.fillStyle(g.threat==='chase'?0xe45c70:0xd6a2a4,g.threat==='chase'?.12:.055)
        this.vision.slice(g.monster.x,g.monster.y,83,angle-.86,angle+.86).fillPath()
      }
      this.label.setPosition(g.will.x,g.will.y-32).setDepth(500)
      this.label.setText(g.hidden?'HIDDEN':nearCover(g)?'E · HIDE':Math.hypot(g.will.x-gate.x,g.will.y-gate.y)<21?'E · GATE':'')
      if(g.threat==='chase' && this.lastThreat!=='chase') this.cameras.main.shake(180,.002)
      if(g.key && !this.lastKey) this.cameras.main.flash(220,175,129,64)
      this.lastThreat=g.threat
      this.lastKey=g.key
      publish()
    }
  }
  return new Phaser.Game({type:Phaser.AUTO,parent,width,height,backgroundColor:'#18131f',pixelArt:true,roundPixels:true,
    scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},scene:Woods,audio:{noAudio:true}})
}
