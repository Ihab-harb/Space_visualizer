import { describe, expect, it, vi } from 'vitest';
import { getTimerAvailability, setTimerAvailability, subscribeTimerAvailability } from './timerAvailability';

describe('timer availability', () => {
  it('publishes changes regardless of whether listeners or the timer mount first', () => {
    expect(getTimerAvailability()).toBe('unknown');
    const listener = vi.fn(getTimerAvailability);
    const unsubscribe = subscribeTimerAvailability(listener);
    try {
      setTimerAvailability('missing');
      setTimerAvailability('missing');
      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener).toHaveReturnedWith('missing');
      expect(getTimerAvailability()).toBe('missing');
      unsubscribe();
      setTimerAvailability('present');
      expect(listener).toHaveBeenCalledTimes(1);
      expect(getTimerAvailability()).toBe('present');
    } finally {
      unsubscribe();
      setTimerAvailability('unknown');
    }
  });
});
