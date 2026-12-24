import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/** Runs when the person comes back to the app after leaving it open in the background. */
export function useReopened(run: () => void) {
  const latest = useRef(run);
  useEffect(() => { latest.current = run; });
  useEffect(() => {
    let away = false;
    const listener = AppState.addEventListener('change', state => {
      if (state === 'background') away = true;
      else if (state === 'active' && away) { away = false; latest.current(); }
    });
    return () => listener.remove();
  }, []);
}
