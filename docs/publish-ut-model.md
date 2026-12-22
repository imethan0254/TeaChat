# 把 UT 測試引擎發佈到 npm(讓別的專案也能 `npm install`)

讓 `ut-model-a` 上架公開 npm,之後任何 DS-based 專案都能
`npm install ut-model-a` 套用你的測試引擎(套得到、改不到引擎,
所有客製仍在消費端寫 config)。

> 前提:消費端專案必須是 **React 18+ / Tailwind v4 / `@qijenchen/design-system`** 技術棧。
> DS 與本套件都在 **public npm**,免私有 registry、免 token 即可安裝。
> 純 HTML / 非 DS 技術棧不適用(那要另做「不依賴 DS 的獨立版」)。

---

## 一、一次性設定(只有套件擁有者能做)

做完之後,改引擎或 skill 只要合併進 `main`,就會自動發佈到 npm,不需要 token、也不用在本機跑指令。

1. **開啟 GitHub Actions**:到 [Actions 頁](https://github.com/imethan0254/TeaChat/actions),
   按「I understand my workflows, go ahead and enable them」。
   (本 repo 是 fork,GitHub 預設不執行 workflow;開啟後 `audit.yml` 等既有檢查也會開始跑。)
2. **讓 npm 信任這個 workflow**:登入 npm → [`ut-model-a` 的 Settings](https://www.npmjs.com/package/ut-model-a/access)
   → Trusted Publisher → GitHub Actions,填:

   | 欄位 | 值 |
   |---|---|
   | Organization or user | `imethan0254` |
   | Repository | `TeaChat` |
   | Workflow filename | `publish-ut-model.yml` |
   | Environment name | 留空 |
   | Allowed actions | 勾選 **`npm publish`**(預設只允許 `npm stage publish`,不勾會被拒絕) |

3. **發第一次**:Actions → **Publish ut-model-a** → Run workflow。

---

## 二、之後每次更新

合併進 `main` 就好。`.github/workflows/publish-ut-model.yml` 會在 `packages/ut-model-a/` 或
`.claude/skills/apply-ut-model-a/` 有變動時:檢查型別與建置 → 決定版號 → 發佈。

- **版號**:預設用 npm 上的最新版 patch +1(0.1.1 → 0.1.2),不會寫回 repo,所以 repo 內的版號可能比 npm 舊。
- **破壞性改動**:先手動把 `packages/ut-model-a/package.json` 升成 `0.2.0` 再合併。使用端的 `^0.1.x`
  不會自動跳到 0.2,要各自手動升級,避免他們的測試突然壞掉。
- 自動發佈失敗時的備案:最新 `main` 上 `cd packages/ut-model-a && npm publish`(需先 `npm login`,
  且版號要比 npm 上的新)。

---

## 三、消費端怎麼用(給同事的安裝說明)

在對方的 DS-based 專案裡:

```bash
npm install ut-model-a
npm install react react-dom @qijenchen/design-system lucide-react   # peer deps
```

確認專案已具備 **Tailwind v4 + DS token CSS**(沒有 token 會破版;最省事是直接
fork ds-product-template)。接著照 `packages/ut-model-a/README.md` 寫 `UTProject`
config + variant adapter,然後:

```tsx
import { UsabilityTest, UsabilityTestAB } from 'ut-model-a'

<UsabilityTestAB project={project} order={['A','B','C']} record submit={utSubmit} />
```

想共用同一個結果收集庫 → 把 `submit` 指到同一個 Supabase(見 `docs/ut-results-supabase.md`),
用 `test_id` 區分不同測試即可,不必每個測試各建一張表。

---

## 四、使用端自動更新(每個 repo 做一次)

在使用端 repo 的根目錄:

```bash
npm update ut-model-a        # 已經裝過舊版的人才需要(0.1.1 起才有下面的指令)
npx ut-model-a setup
```

把產生的檔案 commit、push 到預設分支,之後每天會自動:更新套件與 skill → 跑建置 → 通過才推送到預設分支。
有接 Netlify Git integration 的 repo 會跟著重新部署。

- 想立刻更新:該 repo 的 Actions → **Update ut-model-a** → Run workflow。
- 不想自動更新:刪掉 `.github/workflows/update-ut-model.yml`,改成需要時手動 `npm update ut-model-a && npx ut-model-a sync`。
- `.claude/skills/apply-ut-model-a/` 由套件管理,自己改的內容會在下次更新時被覆蓋。
- 只支援 npm(要有 `package-lock.json`);fork 來的 repo 要先在 Actions 頁開啟 workflow。
- 公開 repo 若 60 天沒有任何活動,GitHub 會停用排程,到 Actions 頁重新開啟即可。
- 預設分支若有保護規則擋住直接推送,自動更新會失敗,要允許 GitHub Actions 推送。

因為使用端只寫 config、不 fork 引擎,更新不會動到他們的測試內容。

---

## 五、常見狀況

| 狀況 | 解法 |
|---|---|
| 自動發佈失敗,訊息提到權限或驗證 | 對照「一、步驟 2」的欄位;大小寫要一致,`npm publish` 要勾選 |
| 手動 `npm publish` 要 OTP | 開了 2FA 就會問,輸入 app 的 6 碼即可 |
| 403 Forbidden | 名稱已被別人佔用,或你不是這個套件的擁有者 → 換名稱,或用擁有者帳號發 |
| 消費端裝完畫面破版 | 少了 Tailwind v4 / DS token CSS;確認專案有載入 DS tokens |
| 想先不上公開 npm | 改用 `npm pack` 產 `.tgz` 丟給對方 `npm install ./xxx.tgz`;或發到 GitHub Packages(改 `publishConfig.registry`) |
| 想撤回剛發錯的版本 | 72 小時內 `npm unpublish ut-model-a@<版本>`(逾時不可 unpublish,只能發新版) |

---

## 六、備註:發佈內容

`package.json` 的 `files` 決定上傳內容 = 編譯後的 `dist/`、使用端指令 `bin/`、自動更新範本 `templates/`、
`skill/`(打包時從 `.claude/skills/apply-ut-model-a` 複製)+ README。`src/` 不會打包進套件,消費端拿到的是
**已鎖定的引擎**,改不到內部實作——符合「套得到、改不到引擎」的設計。
`npm pack --dry-run` 可在發佈前預覽會打包哪些檔。
