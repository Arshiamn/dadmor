import type { Lang } from '../../lib/tools'
import { faDigits } from '../../lib/tools'
import './ToolStepNavigation.css'

type Props = {
  lang: Lang
  current: number
  total: number | null
  canContinue: boolean
  onPrevious: () => void
  onNext: () => void
}

export default function ToolStepNavigation({
  lang,
  current,
  total,
  canContinue,
  onPrevious,
  onNext,
}: Props) {
  const step = Math.max(1, total === null ? current : Math.min(current, total))
  const progress = total === null ? 0 : Math.round((step / total) * 100)
  const copy = lang === 'fa'
    ? { label: 'گام', previous: 'قبلی', next: 'بعدی', last: 'گام آخر', unknown: 'پس از انتخاب خدمت، تعداد گام ها مشخص می شود.' }
    : { label: 'Step', previous: 'Back', next: 'Next', last: 'Last step', unknown: 'Choose a service to see the number of steps.' }

  return (
    <nav className="tool-flow-navigation" aria-label={lang === 'fa' ? 'پیشروی گام ها' : 'Step navigation'}>
      <div className="tool-flow-position" aria-live="polite" aria-atomic="true">
        <span>{copy.label} {faDigits(step, lang)}{total === null ? '' : ` / ${faDigits(total, lang)}`}</span>
        {total !== null && total > 1 && step === total && <span className="tool-flow-last">{copy.last}</span>}
      </div>
      <div
        className="tool-flow-meter"
        role="progressbar"
        aria-label={lang === 'fa' ? 'پیشرفت' : 'Progress'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        aria-valuetext={total === null ? copy.unknown : `${faDigits(step, lang)} / ${faDigits(total, lang)}`}
      >
        <span style={{ inlineSize: `${progress}%` }} />
      </div>
      <div className="tool-flow-actions">
        <button type="button" className="btn btn-ghost tool-flow-button" onClick={onPrevious} disabled={step <= 1}>
          {copy.previous}
        </button>
        {(total === null || step < total) && (
          <button type="button" className="btn btn-primary tool-flow-button" onClick={onNext} disabled={!canContinue}>
            {copy.next}
          </button>
        )}
      </div>
    </nav>
  )
}
