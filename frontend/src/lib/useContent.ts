import { useEffect, useRef, useState } from 'react';

export type ContentState<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'error' };

export function useContent<T>(load: () => Promise<T>, key: string): ContentState<T> {
  const [state, setState] = useState<ContentState<T>>({ status: 'loading' });
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    let active = true;
    setState({ status: 'loading' });
    loadRef
      .current()
      .then((data) => {
        if (active) {
          setState({ status: 'ready', data });
        }
      })
      .catch(() => {
        if (active) {
          setState({ status: 'error' });
        }
      });
    return () => {
      active = false;
    };
  }, [key]);

  return state;
}
