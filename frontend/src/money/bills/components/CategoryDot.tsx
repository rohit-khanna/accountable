import { categoryLabel } from '../lib/rules'
import type { Category } from '../types'

/** A bill's category: a dot in its color and its name, never a chip, so it doesn't clash with the status chips. */
export default function CategoryDot({ category }: { category: Category }) {
  return (
    <span className="cat-dot">
      <i className={`cat-${category}`} aria-hidden="true" />
      {categoryLabel(category)}
    </span>
  )
}
