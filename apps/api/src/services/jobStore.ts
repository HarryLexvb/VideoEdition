import { Job } from '../types';

// In-memory store: jobs are lost on restart.
const store = new Map<string, Job>();

export const jobStore = {
  set(job: Job): void {
    store.set(job.id, job);
  },

  get(id: string): Job | undefined {
    return store.get(id);
  },

  list(): Job[] {
    return [...store.values()];
  },

  update(id: string, updates: Partial<Job>): void {
    const job = store.get(id);
    if (job) {
      store.set(id, { ...job, ...updates });
    }
  },

  /** Forgets finished jobs created before `timestamp`. */
  prune(timestamp: number): void {
    for (const job of store.values()) {
      const finished = job.status === 'completed' || job.status === 'failed';
      if (finished && job.createdAt.getTime() < timestamp) store.delete(job.id);
    }
  },
};
