# ut-model-a

**易用性測試模型 A** — 一個版本鎖定、可重用的 A/B(/C)易用性測試引擎。
使用者可以拿它套自己的 prototype,**改不到引擎本體**,只填「測試目標 + 任務 + 變體」。

## 兩種測試情境

| 情境 | 誰操作 | 怎麼收意見 | 元件 |
|---|---|---|---|
| **個人易用性測試** | 受測者自己 | 依實際操作判定任務成敗 + 問卷 | `UsabilityTest` / `UsabilityTestAB` |
| **團體易用性測試** | 會議主持人一人 | 主持人帶大家討論,代為勾選選項卡片、寫附註 | `UsabilityTestGroup` |

兩種情境共用同一組 `variants`。團體情境的寫法見[下方](#團體易用性測試會議由主持人操作)。

## 個人情境:引擎包了什麼(你不用自己做)

- 測試前 intro 畫面(測試名稱 / 目標 / 須知 / 受測者姓名)+ 密碼閘門
- 進行中右下角**可拖曳懸浮任務面板**、左上角版本/錄音狀態列
- **依使用者實際操作判定任務成敗**(不是按了「完成」就算過)
- **放聲思考**逐字稿(瀏覽器 Web Speech API,免後端)+ 關鍵字重點擷取
- A→B **雙版本綜合流程**與綜合結論
- 結果頁:成功率、逐項 summary、逐字稿、**Excel / 純文字匯出**

消費端只提供一個 `UTProject` config,引擎負責其餘全部。

## 安裝

```bash
npm install ut-model-a
# peer deps(需自行安裝):react, react-dom, @qijenchen/design-system, lucide-react
npm install react react-dom @qijenchen/design-system lucide-react
```

### 前置需求(重要)

本引擎的畫面是用 **`@qijenchen/design-system` 的元件 + Tailwind v4 tokens** 畫的,所以消費端專案**必須**具備:

- React 18+(建議 19)
- **Tailwind v4**,且載入 DS 的 token CSS(`--color-*` / `--space-*` 等)——沒有 token,元件會變成無樣式/破版
- `@qijenchen/design-system`(public npm 可直接裝)與 `lucide-react`
- CSS 有用 `@source` 掃描 DS 原始碼(DS 元件本來就需要);自 0.1.2 起**不用**再另外掃描本套件

> 最省事的方式:直接 fork「ds-product-template」,Tailwind + DS tokens 已配好;或在你既有的 DS-based 專案裡安裝本套件。純 HTML / 非 DS 技術棧**不適用**。

## 自動更新(每個 repo 做一次)

```bash
npx ut-model-a setup   # 在 repo 根目錄執行,再把產生的檔案 commit、push
```

會裝好 Claude Code 的 `/apply-ut-model-a` skill,以及一支每天執行的 GitHub Actions:更新本套件與 skill → 跑建置 → 通過才推送到預設分支。只會更新到相容版本(`^0.1.x` 不會自動跳到 0.2)。不想自動更新就刪掉 `.github/workflows/update-ut-model.yml`;只想同步 skill 用 `npx ut-model-a sync`。

## 你只填這四樣(對外契約)

```ts
import type { UTProject } from 'ut-model-a'

type MyAction = { type: 'open-room' } | { type: 'submit' } // 你的 prototype 吐的操作事件

const project: UTProject<MyAction> = {
  id: 'my-test',
  title: 'UT – 我的測試',
  goal: '一句話描述要驗證什麼',
  instructions: ['受測須知…'],
  tasks: [
    {
      id: 't1',
      title: '請受測者做的事',
      check: (actions) =>
        actions.some((a) => a.type === 'open-room')
          ? { ok: true }
          : { ok: false, reason: '沒有真的做到' },
    },
  ],
  variants: {
    A: { label: '版本 A', render: ({ onAction }) => <MyProto onAction={onAction} /> },
    B: { label: '版本 B', render: ({ onAction }) => <MyProto variantB onAction={onAction} /> },
  },
}
```

關鍵:`variant.render({ onAction })` 把**你自己的 prototype** 包進來,使用者每做一個關鍵操作就 `onAction(...)`,`task.check(actions)` 才能判定成敗。

## 跑起來

```tsx
import { UsabilityTest, UsabilityTestAB } from 'ut-model-a'

<UsabilityTestAB project={project} order={['A', 'B']} /> // A→B 綜合
<UsabilityTest project={project} variant="A" />                          // 只測單版
```

## API

| 匯出 | 說明 |
|---|---|
| `UsabilityTest({ project, variant, password?, record?, defaultLang?, estimatedMinutes? })` | 單版本流程 |
| `UsabilityTestAB({ project, order?, password?, record?, defaultLang?, estimatedMinutes? })` | 多版本綜合流程(預設 `order=['A','B']`) |
| `UsabilityTestGroup({ project, order?, password?, record?, defaultLang?, estimatedMinutes? })` | 團體易用性測試(預設 `order` = variants 的順序、`estimatedMinutes=30`) |
| `UTGroupProject<A>` / `GroupTopic` / `GroupQuestion` / `GroupOption` | 團體情境的對外型別 |
| `UTProject<A>` / `UTask<A>` / `UTVariant<A>` | 對外型別,`A` = 你的操作事件 union |
| `counterbalancedOrders(variants)` | 產生平衡順序集合(見下) |

`password` 是**選用**的元件層密碼閘門(不傳 = 不擋)。在 Storybook 中**不要**用它(會出現在 Controls 而外洩);請改在 `.storybook/preview.tsx` 用 preview decorator 綁一個 Storybook 維度的密碼(預設 `0000`)—— 這樣鎖在 Storybook 層、不會出現在 story Controls。真正要鎖死(防繞過)請用 Netlify Basic Password(edge 層)。

**結果不會送到任何後端**:只在受測者的瀏覽器產生 Excel / 文字匯出(錄影版另有 webm)。舊版的 `submit` prop 已停用,傳了也沒作用。

## 團體易用性測試(會議,由主持人操作)

會議中由主持人一人操作 prototype,帶大家逐題討論並代為勾選。沒有任務成敗、沒有量表,每一題都是可複選的選項卡片。

```tsx
import { UsabilityTestGroup, type UTGroupProject } from 'ut-model-a'

const project: UTGroupProject<MyAction> = {
  id: 'my-group-test',
  title: 'UT – 我的團體測試',
  goal: '這場討論要得到什麼結論',
  topics: [
    { id: 'home', title: '打開首頁,停在列表', hint: '先讓大家安靜看 10 秒',
      questions: [
        { id: 'feel', prompt: '看到這個畫面,大家的感覺比較接近哪些?',
          options: [
            { id: 'clear', label: '一眼就知道要點哪裡' },
            { id: 'lost', label: '找不到下一步在哪裡', description: '按鈕不明顯' },
          ] },
      ] },
  ],
  wrapUp: [ /* 全部版本看完後的總結題目,格式同 questions,可省略 */ ],
  variants: { /* 與個人情境相同 */ },
}

<UsabilityTestGroup project={project} order={['A', 'B']} />
```

- **封面**:日期自動帶入、參與人數選填,不問姓名與 email;內建主持須知。
- **主持面板**:可拖曳、可收合,討論時 prototype 一直看得到、也能操作。
- **選項卡片**:整張可點、可複選,每張都有附註;最後一張固定是引擎附加的「其他」(可手寫),不用自己列。
- **上一步**:可跨主題、跨版本退回,已填內容都會保留;結果頁也能「返回修改」。
- **結果**:同一題的各版本排在一起比較,自動下載 Excel(含沒勾選的選項與所有附註)。
- **不錄音、不用語音辨識**;只有加 `record` 才會錄畫面與現場聲音,封面會提醒先取得與會者同意。
- 內容只存在主持人的瀏覽器分頁,討論途中關閉或重整會先跳出提醒。

## 摘要頁自動交付(Excel + 螢幕錄製)

到結果頁時引擎會**自動把測試結果 Excel 下載**到使用者的下載資料夾,並跳一個 toast 告知。

加 `record` prop 可額外**錄製整個測試過程(畫面 + 麥克風講話聲)**,結束自動下載 `.webm`:

```tsx
<UsabilityTestAB project={project} order={['A', 'B', 'C']} record />
<UsabilityTest project={project} variant="A" record />
```

限制(瀏覽器層面,務必知道):
- `record` 啟用時,測試**開始**會跳「分享畫面」授權框,使用者須自行選擇分享範圍(瀏覽器強制,不能自動)。建議 **Chrome / Edge**(Safari 對螢幕錄製支援有限)。
- toast **只通知、不附按鈕**:網頁無法打開作業系統的「下載」資料夾(沒有這種 API)。檔案就在使用者的預設下載資料夾。
- 自動下載依賴「結束前剛點過按鈕」的近期互動;首次多檔下載 Chrome 可能問一次「允許多個下載」。

## 問卷(survey)— 任務後 / 測試後安插主觀回饋

在任務的「實際操作判定」之外,可在 config 加問卷,捕捉主觀感受與開放性意見。v1 題型:
`singleEase`(SEQ 單題難易度量表,預設 7 點)、`writtenResponse`(開放式文字,可設最低字數)。

```ts
const project: UTProject<MyAction> = {
  ...
  // 每個任務完成後彈出(overlay);單一 task 可用 task.postTask 覆寫
  postTaskSurvey: [
    { id: 'seq', questionType: 'singleEase',
      prompt: '整體而言,這個任務有多容易或多困難?',
      scalePoints: 7, anchors: { min: '非常困難', max: '非常容易' } },
  ],
  // 整場測試結束、結果頁前彈出一次
  postTestSurvey: [
    { id: 'like', questionType: 'writtenResponse', prompt: '這幾個版本中,哪一個比較好用?可以說說原因嗎?', required: false },
  ],
  tasks: [
    { id: 't1', title: '…', check: (a) => …,
      // 只在這個任務後問一題開放題(覆寫 project.postTaskSurvey)
      postTask: [{ id: 't1-open', questionType: 'writtenResponse', prompt: '剛剛操作時你在想什麼?', required: false }] },
  ],
}
```

任務後問卷可以「返回任務繼續操作」,已填的內容會保留到再次打開。問卷回應會進結果頁,並一併匯出 Excel / 文字。文案請維持中性、非引導(要「你的第一印象是什麼?」不要「你喜歡嗎?」),開放題建議單場 ≤ 1–2 題避免疲勞。
> roadmap(尚未做):ratingScale / likert / nps(含計分) / multipleChoice / matrix / SUS 題組 / 跳題邏輯 / 期望vs體驗散佈圖。

## 雙語(中文 / English)

測試說明頁右上角有語言切換,**預設中文**,切 English 後整個流程(引擎文字 + 你的內容)都變英文。

- 引擎自身文字內建 zh/en。
- 你的內容用 `Localized` 提供雙語:`string`(不分語言)或 `{ zh, en }`。
  ```ts
  title: { zh: '我的測試', en: 'My test' }
  tasks: [{ title: { zh: '…', en: '…' }, check: (a) => ok ? { ok: true } : { ok: false, reason: { zh: '…', en: '…' } } }]
  variants: { A: { label: { zh: '版本 A', en: 'Version A' }, render } }
  ```
- 預設語言可用 `defaultLang="en"` 覆寫(預設 `'zh'`)。
- SEQ 量表錨點不給就用引擎內建雙語(非常困難/非常容易 ↔ Very difficult/Very easy)。

## 摘要頁分析:做失敗卻自評偏容易(false-easy)

結果頁會特別用警示區塊標出「實際**失敗**、但任務後 SEQ 自評落在偏『容易』(分數 / 量表 ≥ 0.7)」的任務 —— 代表受測者誤以為自己輕鬆完成,最值得回放 / 訪談。也會寫進 Excel / 文字匯出。需該任務有 `singleEase` 任務後問卷才偵測得到。

## 消除順序效應(counterbalancing)

`counterbalancedOrders(variants)` 產生 cyclic Latin square 的順序集合(每版在每位置各一次),每個順序做成一支綜合 story 即可平衡 order bias:

```ts
import { counterbalancedOrders } from 'ut-model-a'
counterbalancedOrders(['A', 'B'])      // [['A','B'], ['B','A']]
counterbalancedOrders(['A', 'B', 'C']) // [['A','B','C'], ['B','C','A'], ['C','A','B']]
// 各順序:<UsabilityTestAB project={p} order={ord} record />
```

## 設計原則

引擎對「被測 prototype」完全不可知 —— 它只認識 `render()` 與 `onAction`。
所有 prototype-specific 的東西(變體長相、操作事件)都在消費端,不在這個套件。
要改流程/結果頁/匯出格式 → 改的是引擎本體、發新版本,不在消費端 fork。
