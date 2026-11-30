export type TimerAvailability = 'unknown' | 'present' | 'missing';

let availability: TimerAvailability = 'unknown';
const listeners = new Set<() => void>();

export function getTimerAvailability(): TimerAvailability {
  return availability;
}

export function setTimerAvailability(next: TimerAvailability): void {
  if (availability === next) return;
  availability = next;
  for (const listener of listeners) listener();
}

export function subscribeTimerAvailability(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
