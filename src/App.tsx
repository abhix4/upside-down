import { useEffect, useRef, useState } from 'react'
import { interact, nearCover, start, type Game } from './game'
import { launch } from './scene'
import './App.css'

const bindings: Record<string, string> = {
  arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down',
  arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right',
}
const controls = [['up', '↑'], ['left', '←'], ['down', '↓'], ['right', '→']]
const threatLabel = { patrol: 'Patrolling', chase: 'Chasing', search: 'Searching' }

function readHud(game: Game) {
  return {
    hidden: game.hidden, key: game.key, cover: nearCover(game), threat: game.threat,
    outcome: game.outcome, hint: game.hint,
  }
}

export default function App() {
  const canvas = useRef<HTMLDivElement>(null)
  const game = useRef(start())
  const pressed = useRef(new Set<string>())
  const [hud, setHud] = useState(() => readHud(game.current))
  const [expanded, setExpanded] = useState(false)

  function reset() {
    pressed.current.clear()
    game.current = start()
    setHud(readHud(game.current))
  }

  useEffect(() => {
    if (!canvas.current) return
    let lastHud = ''
    const engine = launch(canvas.current, () => game.current, pressed.current, () => {
      const next = readHud(game.current)
      const snapshot = JSON.stringify(next)
      if (lastHud !== snapshot) {
        lastHud = snapshot
        setHud(next)
      }
    })
    function keydown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const key = event.key.toLowerCase()
      if (bindings[key]) {
        event.preventDefault()
        pressed.current.add(bindings[key])
      }
      if (key === 'e' && !event.repeat) interact(game.current)
      if (key === 'escape') setExpanded(false)
    }
    const keyup = (event: KeyboardEvent) => pressed.current.delete(bindings[event.key.toLowerCase()])
    const clear = () => pressed.current.clear()
    window.addEventListener('keydown', keydown)
    window.addEventListener('keyup', keyup)
    window.addEventListener('blur', clear)
    return () => {
      engine.destroy(true)
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('blur', clear)
    }
  }, [])

  const prompt = hud.hint || (hud.hidden ? 'You’re hidden. Press E to leave cover.' :
    hud.cover ? 'Press E to hide in the blue brush.' :
    hud.key ? 'Key secured. Head to the northeast gate and press E.' : 'Find the gold key near the north clearing.')

  return (
    <main>
      <header className="masthead">
        <div>
          <p className="eyebrow">HAWKINS, INDIANA <span> / </span> 1983</p>
          <h1>Escape the<br className="mobile-break" /> Upside Down</h1>
          <p className="subtitle">Play as Will. Stay out of sight and find a way home.</p>
        </div>
        <button className="reset" type="button" onClick={reset}><span aria-hidden="true">↻</span> Restart</button>
      </header>
      <div className="layout">
        <section className={expanded ? 'game expanded' : 'game'} aria-label="Escape the Upside Down">
          <div className="game-bar">
            <span className="location"><i /> THE WOODS</span>
            <button className="expand" type="button" aria-label={expanded ? 'Exit expanded view' : 'Expand game'}
              aria-pressed={expanded} onClick={() => setExpanded(!expanded)}>⛶</button>
          </div>
          <div className="viewport">
            <div ref={canvas} className="phaser-stage" />
            {hud.outcome && <div className="result" role="status">
              <div>
                <p className="eyebrow">{hud.outcome === 'escaped' ? 'GATE OPEN' : 'DETECTED'}</p>
                <h2>{hud.outcome === 'escaped' ? 'Will escaped' : 'Will was caught'}</h2>
                <button type="button" onClick={reset}>Play again</button>
              </div>
            </div>}
          </div>
          <footer className="game-footer">
            <p aria-live="polite">{prompt}</p>
            <div className="keys">
              <div className="key-group">{controls.map(([dir, label]) => <button key={dir} type="button" aria-label={'Move ' + dir}
                onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); pressed.current.add(dir) }}
                onLostPointerCapture={() => pressed.current.delete(dir)}
                onKeyDown={event => { if (event.key === ' ' || event.key === 'Enter') pressed.current.add(dir) }}
                onKeyUp={event => { if (event.key === ' ' || event.key === 'Enter') pressed.current.delete(dir) }}
                onBlur={() => pressed.current.delete(dir)}>{label}</button>)}</div>
              <button type="button" onClick={() => interact(game.current)} aria-label="Interact">E</button>
            </div>
          </footer>
        </section>
        <aside className="briefing">
          <div className="briefing-head"><p className="eyebrow">OBJECTIVE</p><h2>Find a way home</h2></div>
          <ol>
            <li className={hud.key ? 'done' : ''}><span className="objective-icon gold" aria-hidden="true">{hud.key ? '✓' : '◆'}</span><div><strong>Find the gate key</strong><p>North clearing</p></div></li>
            <li><span className="objective-icon blue" aria-hidden="true">▰</span><div><strong>Hide in blue brush</strong><p>Press E to enter or leave</p></div></li>
            <li className={hud.outcome === 'escaped' ? 'done' : ''}><span className="objective-icon red" aria-hidden="true">{hud.outcome === 'escaped' ? '✓' : '▥'}</span><div><strong>Escape through the gate</strong><p>Northeast corner</p></div></li>
          </ol>
          <div className={'tracker ' + hud.threat}>
            <p className="eyebrow">DEMOGORGON</p>
            <p><i /> {threatLabel[hud.threat]}</p>
            <span>Will is {hud.hidden ? 'hidden' : 'exposed'}</span>
          </div>
          <p className="guide"><kbd>WASD</kbd> or <kbd>↑ ↓ ← →</kbd> to move<br /><kbd>E</kbd> to interact</p>
        </aside>
      </div>
    </main>
  )
}
