// Feature gates. Every feature is open to every wallet: there is no early-access window and no token
// that unlocks anything. Kept as one function so a page can ask before it shows a feature.
export function useFeatureOpen(path: string, owner?: string) {
  void path
  void owner
  return true
}
