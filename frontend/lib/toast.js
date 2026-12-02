import { createStore, useStore } from "./store";

// One toast for the whole app: call toast("Saved") from anywhere
const toastStore = createStore({ message: "", visible: false });
export const useToast = () => useStore(toastStore);

let timer;
export function toast(message) {
  toastStore.set({ message, visible: true });
  clearTimeout(timer);
  timer = setTimeout(() => toastStore.set({ visible: false }), 2600);
}
