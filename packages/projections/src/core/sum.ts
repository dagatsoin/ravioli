/**
 * The accumulator of a `sum` (spec/VIEWS.md, OP-S1, OP-S3): the exact sum of what was added, kept as doubles that do
 * not overlap, the smallest first (Shewchuk's partials, as Python's `fsum` keeps them), and rounded once when read.
 * A term is removed by adding its opposite.
 */
export class ExactSum {
  private readonly partials: number[] = []
  /** the total, or a partial sum of it, left the range: it never comes back (OP-S2) */
  private over = false

  add(term: number): void {
    const p = this.partials
    let x = term
    let n = 0
    for (let j = 0; j < p.length; j++) {
      let y = p[j]
      if (Math.abs(x) < Math.abs(y)) {
        const t = x
        x = y
        y = t
      }
      const hi = x + y
      if (!Number.isFinite(hi)) {
        this.over = true
        return
      }
      const lo = y - (hi - x)
      if (lo !== 0) p[n++] = lo
      x = hi
    }
    p.length = n
    if (x !== 0) p.push(x)
  }

  /** The total rounded to the nearest double, ties to even; `0` for nothing, never `-0`; `Infinity` once over. */
  value(): number {
    if (this.over) return Infinity
    const p = this.partials
    let n = p.length
    if (n === 0) return 0
    let hi = p[--n]
    let lo = 0
    while (n > 0) {
      const x = hi
      const y = p[--n]
      hi = x + y
      lo = y - (hi - x)
      if (lo !== 0) break
    }
    // half-way between two doubles: what lies below says on which side of the half the total is
    if (n > 0 && ((lo < 0 && p[n - 1] < 0) || (lo > 0 && p[n - 1] > 0))) {
      const y = lo * 2
      const x = hi + y
      if (y === x - hi) hi = x
    }
    return hi
  }
}
