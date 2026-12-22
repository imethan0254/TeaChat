#!/usr/bin/env node
// 使用端指令(在 repo 根目錄執行):
//   npx ut-model-a setup  一次性:裝好每日自動更新 workflow,並同步 skill
//   npx ut-model-a sync   只同步 skill(自動更新 workflow 每次都會跑)
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const pkg = join(dirname(fileURLToPath(import.meta.url)), '..')
const SKILL = '.claude/skills/apply-ut-model-a'
const WORKFLOW = '.github/workflows/update-ut-model.yml'

function fail(msg) { console.error(`✗ ${msg}`); process.exit(1) }

function sync() {
  const src = join(pkg, 'skill')
  if (!existsSync(join(src, 'SKILL.md'))) fail('套件內找不到 skill,請先更新:npm update ut-model-a')
  rmSync(SKILL, { recursive: true, force: true })
  cpSync(src, SKILL, { recursive: true })
  console.log(`✓ skill 已同步 → ${SKILL}(由套件管理,請勿手動修改,下次更新會被覆蓋)`)
}

function setup() {
  if (!existsSync('package-lock.json')) {
    fail('找不到 package-lock.json;自動更新只支援 npm。可改跑 npx ut-model-a sync 只同步 skill。')
  }
  sync()
  mkdirSync(dirname(WORKFLOW), { recursive: true })
  cpSync(join(pkg, 'templates/update-ut-model.yml'), WORKFLOW)
  console.log(`✓ 每日自動更新已安裝 → ${WORKFLOW}`)
  console.log('下一步:把這兩個檔案 commit 並 push 到預設分支,之後就會自動更新。')
}

const cmd = process.argv[2]
if (cmd !== 'setup' && cmd !== 'sync') fail('用法:npx ut-model-a setup | sync')
if (!existsSync('.git') || !existsSync('package.json')) fail('請在 repo 根目錄執行(要有 .git 和 package.json)')
if (cmd === 'setup') setup()
else sync()
