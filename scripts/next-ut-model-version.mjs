// 印出 ut-model-a 下一個要發佈的版號。
//   node scripts/next-ut-model-version.mjs <repo 內版號> <npm 最新版號>
// repo 版號比較新(手動升了 minor/major)→ 用它;否則 npm 最新版 patch +1。
const [local, latest] = process.argv.slice(2).map((v) => {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v ?? '')
  if (!m) { console.error(`版號格式不對:${v}`); process.exit(1) }
  return m.slice(1).map(Number)
})
const diff = local.map((n, i) => n - latest[i]).find((d) => d !== 0) ?? 0
console.log((diff > 0 ? local : [latest[0], latest[1], latest[2] + 1]).join('.'))
