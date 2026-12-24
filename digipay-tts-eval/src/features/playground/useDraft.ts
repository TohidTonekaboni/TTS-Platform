import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { api } from '../../api';
import { keys } from '../../hooks/queries';
import type { Draft, Experiment } from '../../types/domain';

/** Local editing state, saved to the backend shortly after the user stops typing. */
export function useDraft(experimentId: string, initial: Draft) {
  const client = useQueryClient();
  const [draft, setDraft] = useState(initial);
  const [saveFailed, setSaveFailed] = useState(false);
  const pending = useRef<Draft | null>(null);
  const timer = useRef<number>();

  const flush = useRef(() => {
    window.clearTimeout(timer.current);
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    client.setQueryData<Experiment>(keys.experiment(experimentId), (e) => e && { ...e, draft: next });
    api.saveDraft(experimentId, next).then(
      () => setSaveFailed(false),
      () => setSaveFailed(true),
    );
  });

  // Save anything outstanding when leaving the page.
  useEffect(() => {
    const save = flush.current;
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('pagehide', save);
      save();
    };
  }, []);

  function update(change: Partial<Draft>) {
    const next = { ...draft, ...change };
    setDraft(next);
    pending.current = next;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush.current, 400);
  }

  return { draft, update, saveFailed };
}
