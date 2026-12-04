/* Thinking orb (dissolve) for the two interactive tools — owner request
   2026-12-04: the orb sits at the top of the tool's result column so the
   visitor sees the tool "working". It breathes (idle) while the visitor
   answers; when the answers first become complete it thinks for about a
   second (the beat is skipped under prefers-reduced-motion), shows the
   done check as the result is revealed, then settles back to idle.
   Colours come from the .tool-orb CSS vars in v5.css (dadmor tokens:
   violet dots, live-green check, error red). Decorative only: the real
   result text lives in the DOM as before. */
import { useEffect, useRef, useState } from 'react'
import { ThinkingOrb, type OrbState } from '../dissolve/thinking-orb'

const THINK_MS = 1000
const DONE_MS = 3000

export function useToolOrb(complete: boolean): { orbState: OrbState; revealed: boolean } {
  const [orbState, setOrbState] = useState<OrbState>('idle')
  const [revealed, setRevealed] = useState(false)
  const timers = useRef<number[]>([])
  const wasComplete = useRef(false)

  useEffect(() => {
    const clear = () => {
      timers.current.forEach((t) => window.clearTimeout(t))
      timers.current = []
    }
    if (complete && !wasComplete.current) {
      wasComplete.current = true
      clear()
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (reduced) {
        /* No deliberate beat under reduced motion: reveal at once, show
           the check briefly, then rest. */
        setRevealed(true)
        setOrbState('done')
        timers.current.push(window.setTimeout(() => setOrbState('idle'), DONE_MS))
      } else {
        setRevealed(false)
        setOrbState('thinking')
        timers.current.push(
          window.setTimeout(() => {
            setRevealed(true)
            setOrbState('done')
            timers.current.push(window.setTimeout(() => setOrbState('idle'), DONE_MS))
          }, THINK_MS),
        )
      }
    } else if (!complete && wasComplete.current) {
      wasComplete.current = false
      clear()
      setRevealed(false)
      setOrbState('idle')
    }
    return clear
  }, [complete])

  return { orbState, revealed }
}

export function ToolOrbBadge({ state }: { state: OrbState }) {
  return (
    <div className="tool-orb-wrap" aria-hidden="true">
      <ThinkingOrb state={state} size={84} className="tool-orb" />
    </div>
  )
}
