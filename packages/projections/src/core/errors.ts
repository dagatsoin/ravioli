/** Internal errors (spec/VIEWS.md, section 13): the feeder and the copy disagree, or the engine is misused. */
export class ProjectionInternalError extends Error {
  readonly kind: string

  constructor(kind: string, detail: string) {
    super(`${kind}: ${detail}`)
    this.name = 'ProjectionInternalError'
    this.kind = kind
  }
}

/** A patch that names what the copy does not hold (IE1). */
export const unknownKey = (detail: string): ProjectionInternalError => new ProjectionInternalError('unknown-key', detail)
/** A patch the copy cannot take (IE2). */
export const badRoute = (detail: string): ProjectionInternalError => new ProjectionInternalError('route', detail)
