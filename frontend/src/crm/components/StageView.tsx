import { PlusIcon } from '../../components/Icons'
import PageTitle from '../../components/PageTitle'
import { money, plural } from '../../lib/format'
import { STAGES, stageLabel } from '../lib/stages'
import type { Deal, Stage } from '../types'
import { CardBody, DealFacts, MoveMenu } from './DealCard'

/** The pipeline on small screens: a button per stage, and the cards of the chosen one. */
export default function StageView({
  fetching,
  stage,
  deals,
  figures,
  onChoose,
  onAdd,
  onMove,
}: {
  fetching: boolean
  stage: Stage
  deals: Deal[]
  figures: (stage: Stage) => { count: number; value: number; expected: number }
  onChoose: (stage: Stage) => void
  // Left out for a read-only person, who can't add or move deals.
  onAdd?: () => void
  onMove?: (deal: Deal, stage: Stage) => void
}) {
  const label = stageLabel(stage)
  const total = figures(stage)
  return (
    <>
      <div className="page-h">
        <PageTitle fetching={fetching}>Pipeline</PageTitle>
        {onAdd && (
          <button type="button" className="btn primary" onClick={onAdd} aria-label={`Add deal in ${label}`}>
            <PlusIcon size={16} />
            Add deal
          </button>
        )}
      </div>
      <fieldset className="stages" aria-label="Stage">
        {STAGES.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`chip-${s.id}`}
            aria-pressed={s.id === stage}
            onClick={() => onChoose(s.id)}
          >
            <span>{s.label}</span>{' '}
            <span className="mono" aria-hidden="true">
              {figures(s.id).count}
            </span>
            <span className="sr-only">{plural(figures(s.id).count, 'deal')}</span>
          </button>
        ))}
      </fieldset>
      <section aria-label={label} className={`col-${stage}`}>
        <div className="stage-total">
          <span className="sub">Total in {label}</span>
          <b className="mono" data-testid={`total-${stage}`}>
            {money(total.value)}
          </b>
          <span className="sub">Expected revenue</span>
          <span className="mono" data-testid={`expected-${stage}`}>
            {money(total.expected)}
          </span>
        </div>
        {deals.length === 0 && <p className="fu-none">No deals in {label}.</p>}
        <div className="stage-cards">
          {deals.map((deal) => (
            <article key={deal.id} className="card" aria-label={deal.name}>
              <CardBody deal={deal} />
              <div className="c-acts">
                <details>
                  <summary>
                    Details <span className="sr-only">for {deal.name}</span>
                  </summary>
                  <DealFacts deal={deal} />
                </details>
                {onMove && (
                  <MoveMenu deal={deal} onMove={onMove} className="btn">
                    <span>
                      Move to <span className="sr-only">another stage: {deal.name}</span>
                    </span>
                  </MoveMenu>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  )
}
