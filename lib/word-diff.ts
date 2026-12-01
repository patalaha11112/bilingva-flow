// ============================================
// Word-level comparison of the student's back translation with the original:
// which words of each side have no match on the other (longest common
// subsequence over normalized words). Accents count — si and sí differ —
// but case and punctuation do not.
// ============================================

export type Token = { text: string; norm: string }

const PUNCT = /[¿?¡!.,;:"«»“”()…]/g

/** Words with the spaces kept, so the text can be rebuilt as written */
export function tokenize(text: string): Token[] {
  return text
    .split(/(\s+)/)
    .filter((t) => t.trim())
    .map((t) => ({ text: t, norm: t.toLocaleLowerCase().replace(PUNCT, '') }))
    .filter((t) => t.norm || t.text)
}

/** For each token of `a` and `b`: true when it has a match on the other side */
export function matchWords(a: Token[], b: Token[]): { a: boolean[]; b: boolean[] } {
  const n = a.length
  const m = b.length
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i].norm && a[i].norm === b[j].norm ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const inA = new Array<boolean>(n).fill(false)
  const inB = new Array<boolean>(m).fill(false)
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i].norm && a[i].norm === b[j].norm) { inA[i] = inB[j] = true; i++; j++ }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++
    else j++
  }
  // Punctuation-only tokens never count as a difference
  return {
    a: inA.map((v, k) => v || !a[k].norm),
    b: inB.map((v, k) => v || !b[k].norm),
  }
}
