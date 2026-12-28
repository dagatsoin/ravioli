/** What the engine imports: the error type and the runtime descriptor. The typed constructors are in dsl.ts. */

export type ErrorCode =
  | 'WRITE_OUTSIDE_STEP' | 'DEAD_INSTANCE' | 'INVALID_VALUE' | 'ALREADY_IN_LIST' | 'CYCLE' | 'CROSS_CONTAINER_MOVE'
  | 'REQUIRED_SLOT_VACATED' | 'DANGLING_REFERENCE' | 'TRANSACTION_DOOMED' | 'TRANSACTION_IN_COMPUTED' | 'BATCH_GAP' | 'BAD_PATCH'
  | 'SCHEMA_ERROR' | 'CUSTOM_ALREADY_ATTACHED' | 'DUPLICATE_ID' | 'CREATE_WHILE_WAKING'
  | 'STEP_HELD' | 'HOLD_NOT_AT_REST' | 'FORK_NOT_AT_REST'

export class CrafterError extends Error {
  readonly code: ErrorCode
  constructor(code: ErrorCode, message: string) {
    super(message)
    this.code = code
    Object.setPrototypeOf(this, CrafterError.prototype)
  }
}

/** Runtime descriptor behind every shape and field (built by `shape()`). */
export interface RT {
  kind: string
  [k: string]: any
}

export function resolve(t: any): RT {
  while (t.kind === 'lazy') t = t.fn()
  return t
}
