import { useLayoutEffect, useRef, useState } from 'react'
import DocumentPreview from '../../components/DocumentPreview'
import type { MoneyDocument } from '../../types'

// The document's paper width, as in styles/document.css and the PDF.
const PAPER_WIDTH = 595

/** The document at its paper width, scaled down to fit a narrower box, so its lines never wrap and its totals stay
 * in view on a phone. */
export default function FitDocument({ document }: { document: MoneyDocument }) {
  const box = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const [height, setHeight] = useState<number | undefined>(undefined)

  useLayoutEffect(() => {
    const boxEl = box.current
    const paperEl = paper.current
    // Test browsers have no ResizeObserver: the document is then drawn at full size.
    if (!boxEl || !paperEl || typeof ResizeObserver === 'undefined') return
    const fit = () => {
      const fitted = Math.min(1, boxEl.clientWidth / PAPER_WIDTH)
      setScale(fitted)
      // A scaled element keeps its full height in the layout, so the box is given the scaled height.
      setHeight(paperEl.offsetHeight * fitted)
    }
    const observer = new ResizeObserver(fit)
    observer.observe(boxEl)
    observer.observe(paperEl)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={box} className="doc-fit" style={{ height }}>
      <div ref={paper} className="doc-fit-paper" style={scale < 1 ? { transform: `scale(${scale})` } : undefined}>
        <DocumentPreview document={document} />
      </div>
    </div>
  )
}
