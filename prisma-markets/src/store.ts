import { useSyncExternalStore } from 'react'

type State = { welcomeScreenClosed: boolean; mainMenuOpen: boolean; privateMode: boolean; swapTab: 'swap' | 'bridge' | 'private' }
// Nothing is kept between visits: every visit to / opens on the landing page.

let state: State = { welcomeScreenClosed: false, mainMenuOpen: false, privateMode: false, swapTab: 'swap' }
const listeners = new Set<() => void>()

export function setState(patch: Partial<State>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export function getState() {
  return state
}

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => selector(state),
    () => selector(state),
  )
}

export const actions = {
  setWelcomeScreenClosed: (v: boolean) => setState({ welcomeScreenClosed: v }),
  setMainMenuOpen: (v: boolean) => setState({ mainMenuOpen: v }),
  closeAllMenus: () => setState({ mainMenuOpen: false }),
  setPrivateMode: (v: boolean) => setState({ privateMode: v }),
  setSwapTab: (v: State['swapTab']) => setState({ swapTab: v }),
}
