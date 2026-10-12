/**
 * useApi(fetcher, deps) - custom hook for loading data in a page.
 *
 *   const { data, loading, error, reload, setData } =
 *     useApi(() => journeysApi.get(id), [id]);
 *
 * It wraps the useEffect + useState boilerplate that every page needs and
 * ignores responses that arrive after the component unmounted or after the
 * dependencies changed (avoids the classic "stale response" race).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../api/client';

export default function useApi(fetcher, deps = [], { immediate = true } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(immediate);
  const [error, setError] = useState('');
  const [status, setStatus] = useState(null);

  // Incremented on every call; only the latest call may update state.
  const callId = useRef(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const run = useCallback(async () => {
    const id = ++callId.current;
    setLoading(true);
    setError('');
    try {
      const result = await fetcherRef.current();
      if (id === callId.current) {
        setData(result);
        setStatus(200);
      }
      return result;
    } catch (err) {
      if (id === callId.current) {
        setError(getErrorMessage(err));
        setStatus(err.response?.status || 0);
      }
      return null;
    } finally {
      if (id === callId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (immediate) run();
    // Invalidate in-flight calls when deps change or on unmount.
    return () => {
      callId.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, setData, loading, error, status, reload: run };
}
