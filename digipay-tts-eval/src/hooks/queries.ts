import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api } from '../api';
import type { CreateExperimentInput, CreateRunInput } from '../api/types';

export const keys = {
  models: ['models'] as const,
  experiments: ['experiments'] as const,
  experiment: (id: string) => ['experiments', id] as const,
};

export const useModels = () => useQuery({ queryKey: keys.models, queryFn: () => api.listModels(), staleTime: 60_000 });

export function useExperiments() {
  return useQuery({
    queryKey: keys.experiments,
    queryFn: () => api.listExperiments(),
    refetchInterval: (q) => (q.state.data?.some((e) => e.status === 'processing') ? 1500 : false),
  });
}

/** Loads one experiment and subscribes to job updates while any job is running. */
export function useExperiment(id: string) {
  const client = useQueryClient();
  const query = useQuery({ queryKey: keys.experiment(id), queryFn: () => api.getExperiment(id) });
  const running = query.data?.status === 'processing';

  useEffect(() => {
    if (!running) return;
    return api.subscribe(id, () => void client.invalidateQueries({ queryKey: keys.experiment(id) }));
  }, [id, running, client]);

  return query;
}

export function useExperimentActions() {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: keys.experiments });
  return {
    create: useMutation({ mutationFn: (input: CreateExperimentInput) => api.createExperiment(input), onSuccess: refresh }),
    duplicate: useMutation({ mutationFn: (id: string) => api.duplicateExperiment(id), onSuccess: refresh }),
    remove: useMutation({
      mutationFn: (id: string) => api.deleteExperiment(id),
      onSuccess: (_data, id) => {
        client.removeQueries({ queryKey: keys.experiment(id) });
        return client.invalidateQueries({ queryKey: keys.experiments, exact: true });
      },
    }),
  };
}

export function useRunActions(experimentId: string) {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: keys.experiments });
  return {
    createRun: useMutation({ mutationFn: (input: CreateRunInput) => api.createRun(experimentId, input), onSuccess: refresh }),
    retry: useMutation({ mutationFn: (jobId: string) => api.retryJob(experimentId, jobId), onSuccess: refresh }),
  };
}
