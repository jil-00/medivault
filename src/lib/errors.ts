/**
 * Error helpers shared by service and UI layers.
 * Never include patient data in an error message or log.
 */

interface ErrorWithCode {
  code?: unknown;
}

function readCode(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const code = (error as ErrorWithCode).code;
    if (typeof code === 'string') return code;
  }
  return '';
}

function readMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string') return message;
  }
  return '';
}

/** True when the backend could not be reached at all (network / emulator down). */
export function isTransientBackendError(error: unknown): boolean {
  const code = readCode(error);
  return [
    'unavailable',
    'functions/unavailable',
    'internal',
    'functions/internal',
    'deadline-exceeded',
    'functions/deadline-exceeded',
  ].includes(code);
}

/**
 * A message that is safe and useful to show to the user.
 * Firebase often reports the unhelpful literal string "internal".
 */
export function toUserMessage(error: unknown, fallback: string): string {
  const code = readCode(error);
  const rawMessage = readMessage(error);
  // Never show raw JSON payloads (validation dumps) or Firebase's literal "internal".
  const looksLikeJson = /^\s*[[{]/.test(rawMessage);
  const messageIsUseful =
    rawMessage.length > 0 && rawMessage.toLowerCase() !== 'internal' && !looksLikeJson;

  if (code === 'already-exists' || code === 'functions/already-exists') {
    return messageIsUseful ? rawMessage : 'That slot has just been booked. Please choose another.';
  }
  if (code === 'failed-precondition' || code === 'functions/failed-precondition') {
    return messageIsUseful ? rawMessage : fallback;
  }
  if (code === 'permission-denied' || code === 'functions/permission-denied') {
    return 'You do not have permission to do that in this hospital.';
  }
  if (code === 'unauthenticated' || code === 'functions/unauthenticated') {
    return 'Your session has expired. Please sign in again.';
  }
  if (isTransientBackendError(error)) {
    return 'Cannot reach the hospital server right now. Check your connection and try again.';
  }

  return messageIsUseful ? rawMessage : fallback;
}
