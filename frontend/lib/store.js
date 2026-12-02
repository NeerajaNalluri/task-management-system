import { useSyncExternalStore } from "react";

// A tiny shared store: any component using useStore() re-renders when set() is called.
export function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    initial,
    get: () => state,
    set(patch) {
      state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

// The server has no sessionStorage, so it always renders the store's starting value
export function useStore(store) {
  return useSyncExternalStore(store.subscribe, store.get, () => store.initial);
}
