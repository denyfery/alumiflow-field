import { createContext, type ReactNode, useContext, useState } from 'react';

export type TaskFilter = 'active' | 'survey' | 'installation' | 'done';
const TaskFilterContext = createContext<readonly [TaskFilter, (filter: TaskFilter) => void]>(['active', () => undefined]);

export function TaskFilterSession({ children }: { children: ReactNode }) {
  const state = useState<TaskFilter>('active');
  return <TaskFilterContext.Provider value={state}>{children}</TaskFilterContext.Provider>;
}

export function useTaskFilter() {
  return useContext(TaskFilterContext);
}
