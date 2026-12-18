export type FormStatus =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'success'; message: string }

export const idleStatus: FormStatus = { kind: 'idle' }
export const loadingStatus: FormStatus = { kind: 'loading' }

export function errorStatus(message: string): FormStatus {
  return { kind: 'error', message }
}

export function successStatus(message: string): FormStatus {
  return { kind: 'success', message }
}
