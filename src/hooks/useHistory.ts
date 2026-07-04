import { useState, useCallback } from 'react';
import type { Annotation } from '../types';

export interface HistoryState {
  past: Annotation[][];
  present: Annotation[];
  future: Annotation[][];
}

export function useHistory(initialPresent: Annotation[] = []) {
  const [state, setState] = useState<HistoryState>({
    past: [],
    present: initialPresent,
    future: [],
  });

  const canUndo = state.past.length > 0;
  const canRedo = state.future.length > 0;

  const undo = useCallback(() => {
    setState((curr) => {
      if (curr.past.length === 0) return curr;

      const previous = curr.past[curr.past.length - 1];
      const newPast = curr.past.slice(0, curr.past.length - 1);

      return {
        past: newPast,
        present: previous,
        future: [curr.present, ...curr.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setState((curr) => {
      if (curr.future.length === 0) return curr;

      const next = curr.future[0];
      const newFuture = curr.future.slice(1);

      return {
        past: [...curr.past, curr.present],
        present: next,
        future: newFuture,
      };
    });
  }, []);

  const push = useCallback((newState: Annotation[]) => {
    setState((curr) => {
      // Avoid pushing identical states
      if (JSON.stringify(curr.present) === JSON.stringify(newState)) {
        return curr;
      }

      return {
        past: [...curr.past, curr.present],
        present: newState,
        future: [],
      };
    });
  }, []);

  const reset = useCallback((newPresent: Annotation[] = []) => {
    setState({
      past: [],
      present: newPresent,
      future: [],
    });
  }, []);

  return {
    state: state.present,
    set: push,
    undo,
    redo,
    reset,
    canUndo,
    canRedo,
  };
}
