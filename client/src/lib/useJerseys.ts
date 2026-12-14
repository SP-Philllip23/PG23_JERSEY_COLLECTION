import { useCallback, useEffect, useState } from 'react';
import { api, type JerseyScope } from './api';
import type { Jersey } from './types';

export function useJerseys(scope: JerseyScope) {
  const [jerseys, setJerseys] = useState<Jersey[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    setLoading(true);
    return api
      .listJerseys(scope)
      .then((list) => {
        setJerseys(list);
        setError(null);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [scope]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { jerseys, loading, error, reload };
}

export function useJersey(id: number) {
  const [jersey, setJersey] = useState<Jersey | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .getJersey(id)
      .then((j) => alive && (setJersey(j), setError(null)))
      .catch((e: Error) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [id]);

  return { jersey, setJersey, loading, error };
}
