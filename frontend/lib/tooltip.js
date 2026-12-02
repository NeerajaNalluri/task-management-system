import { createStore, useStore } from "./store";

// One shared chart tooltip that follows the mouse
const tipStore = createStore({ visible: false, title: "", text: "", x: 0, y: 0 });
export const useTooltip = () => useStore(tipStore);

export function showTip(e, title, text) {
  tipStore.set({
    visible: true,
    title,
    text,
    x: Math.min(e.clientX + 14, window.innerWidth - 220),
    y: Math.max(8, e.clientY - 52),
  });
}

export const hideTip = () => tipStore.set({ visible: false });
