# 把 UT 測試引擎發佈到 npm(讓別的專案也能 `npm install`)

讓 `@imethan0254/ut-model-a` 上架公開 npm,之後任何 DS-based 專案都能
`npm install @imethan0254/ut-model-a` 套用你的測試引擎(套得到、改不到引擎,
所有客製仍在消費端寫 config)。

> 前提:消費端專案必須是 **React 18+ / Tailwind v4 / `@qijenchen/design-system`** 技術棧。
> DS 與本套件都在 **public npm**,免私有 registry、免 token 即可安裝。
> 純 HTML / 非 DS 技術棧不適用(那要另做「不依賴 DS 的獨立版」)。

---

## 一、一次性:npm 帳號 + 登入

1. 沒有 npm 帳號 → 到 [npmjs.com/signup](https://www.npmjs.com/signup) 免費註冊。
   - scope `@imethan0254` 必須等於你的 npm 使用者名稱(帳號名 = imethan0254),
     這樣 `@imethan0254/*` 這個 scope 才歸你、才能發佈。
   - 若你的 npm 帳號名不是 `imethan0254`,把 `package.json` 的 `name` 改成
     `@<你的npm帳號>/ut-model-a`(README / stories 的 import 也要一起改)。
2. 開啟兩步驟驗證(npm 現在發佈預設要求):Account → Two-Factor Auth。
3. 本機登入:
   ```bash
   npm login          # 依指示輸入帳號 / 密碼 / OTP;或走瀏覽器 OAuth
   npm whoami         # 印出你的帳號 = 登入成功
   ```

---

## 二、發佈(每次出新版都走這幾步)

```bash
# 1) 確定在 repo 根目錄,拉最新 main
git checkout main && git pull

# 2) 進套件目錄
cd packages/ut-model-a

# 3) 版號 +1(修 bug 用 patch;加功能用 minor;破壞性改動用 major)
npm version patch        # 0.1.0 -> 0.1.1,並自動 commit + tag

# 4) 發佈(scoped 套件要公開;package.json 已設 publishConfig.access=public)
npm publish
#   prepublishOnly 會自動先跑 build 產 dist,再把 dist + README + package.json 打包上傳
```

發佈成功後:

- 套件頁:`https://www.npmjs.com/package/@imethan0254/ut-model-a`
- 任何人即可 `npm install @imethan0254/ut-model-a@latest`
- 把 `npm version patch` 產生的 commit / tag 推回 GitHub:`git push && git push --tags`

> **第一次發佈**也是同樣流程(`npm version` 那步可跳過,直接 `npm publish` 送 0.1.0)。
> 若 `npm publish` 報 **403 / 名稱被佔用**,代表該 scope 不是你的 → 回「一、步驟 1」改 name。

---

## 三、消費端怎麼用(給同事的安裝說明)

在對方的 DS-based 專案裡:

```bash
npm install @imethan0254/ut-model-a
npm install react react-dom @qijenchen/design-system lucide-react   # peer deps
```

確認專案已具備 **Tailwind v4 + DS token CSS**(沒有 token 會破版;最省事是直接
fork ds-product-template)。接著照 `packages/ut-model-a/README.md` 寫 `UTProject`
config + variant adapter,然後:

```tsx
import { UsabilityTest, UsabilityTestAB } from '@imethan0254/ut-model-a'

<UsabilityTestAB project={project} order={['A','B','C']} record submit={utSubmit} />
```

想共用同一個結果收集庫 → 把 `submit` 指到同一個 Supabase(見 `docs/ut-results-supabase.md`),
用 `test_id` 區分不同測試即可,不必每個測試各建一張表。

---

## 四、升級既有消費端

對方要拿新版引擎:

```bash
npm update @imethan0254/ut-model-a          # 依 ^ 範圍拉最新
# 或指定版本
npm install @imethan0254/ut-model-a@0.2.0
```

因為消費端只寫 config、不 fork 引擎,升級不會覆蓋他們的測試內容。

---

## 五、常見狀況

| 狀況 | 解法 |
|---|---|
| `npm publish` 要 OTP | 開了 2FA 就會問,輸入 app 的 6 碼即可 |
| 403 Forbidden | scope `@imethan0254` 非你帳號 → 改 `name` 成你自己的 scope |
| 消費端裝完畫面破版 | 少了 Tailwind v4 / DS token CSS;確認專案有載入 DS tokens |
| 想先不上公開 npm | 改用 `npm pack` 產 `.tgz` 丟給對方 `npm install ./xxx.tgz`;或發到 GitHub Packages(改 `publishConfig.registry`) |
| 想撤回剛發錯的版本 | 72 小時內 `npm unpublish @imethan0254/ut-model-a@<版本>`(逾時不可 unpublish,只能發新版) |

---

## 六、備註:發佈內容只含 dist(不含原始碼)

`package.json` 的 `files: ["dist","README.md"]` 決定上傳內容 = 編譯後的
`dist/index.js` + `dist/index.d.ts` + README。原始 `src/` 不會上傳,消費端拿到的是
**已鎖定的引擎**,改不到內部實作——符合「套得到、改不到引擎」的設計。
`npm pack --dry-run` 可在發佈前預覽會打包哪些檔。
