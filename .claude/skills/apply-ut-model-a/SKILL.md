---
name: apply-ut-model-a
description: 把「易用性測試模型 A」套到一個 prototype 上,產出可跑的 Storybook 測試,支援個人易用性測試(受測者自己操作,可比 A/B/C)與團體易用性測試(會議中由主持人操作、代大家勾選意見)。當使用者說「我想用測試模型 A 套到某個 prototype」「幫某某的 prototype 建一個 A/B 易用性測試」「我要在會議上帶大家測這個 prototype」「set up usability test for this prototype」時使用。需要 prototype 的原始碼在 repo 內(光有 Netlify 網址不夠)。
---

# 套用測試模型 A(ut-model-a)

把鎖定的測試引擎 `ut-model-a` 套到一個 prototype,長出一個可跑的易用性測試 story(個人或團體情境)。**引擎本體不改**,你只產出 config(目標 + 任務 + 變體 adapter)。

## 鐵則(每次都要遵守)

- **與使用者的所有問答一律用「繁體中文」**:用 `AskUserQuestion` 釐清需求時,問題、選項標題(label)、選項說明(description)全部都要繁體中文,不要用英文。
- **產出的 story 一律放在 Storybook 的「UT」資料夾**:`meta.title` 必須以 `UT/` 開頭(例:`UT/<測試名稱>`)。Storybook 會依 title 前綴自動建立側邊欄的「UT」群組 —— 沒有就自動長出來,**不需另外手動建資料夾**;所有用本 skill 產出的測試都集中在這個 UT 資料夾。
  - 注意:`meta.title`(側邊欄路徑)永遠是純字串且以 `UT/` 開頭;`project.title`(畫面標題)才用 `{ zh, en }` 雙語 —— 兩者不同,別搞混。

## 0. 前置確認(缺一不可)

1. **prototype 原始碼在 repo 裡**(React 元件,Claude 讀得到、改得到)。只有部署網址 → 無法埋操作事件、無法可靠生變體;請先把原始碼放進 repo(或用 `npm run create-app` 起一個)。
2. 套件已安裝:`ut-model-a` 在 `package.json`。monorepo 內透過 vite/tsconfig alias 直接讀 source。
3. **不要修改 `packages/ut-model-a/`** —— 那是鎖定的模型。所有客製都在消費端(`apps/<app>/src/...`)。

## 1. 跟使用者釐清(問完才動手)

- **測試情境(第一題,必問)**:用 `AskUserQuestion` 問「這次測試會怎麼進行?」。使用者一開始就講明的話直接照做,不用再問。

  | 選項 | 說明(寫進 description) |
  |---|---|
  | 個人易用性測試 | 受測者一個人操作 prototype 並自己填答;看任務有沒有做對、覺得多容易 |
  | 團體易用性測試(會議) | 主持人在會議中一人操作 prototype,帶大家討論,並代為勾選選項、記錄意見 |

  選**團體** → 第 2、3 步照做後改走 **4T**,不要用第 4、4b、4c 步的任務、量表與問卷設定。
- 受測 prototype 是哪個(`apps/<app>` 路徑 / 元件)?
- 測試目標一句話?(要驗證什麼設計假設)
- 要比幾個版本、各版的**設計差異**是什麼?(A=基底、B=…、C=…)
- (個人)幾個任務?每個任務「做對」的定義是什麼操作?
- (團體)要帶大家看哪幾段畫面?每段想問什麼?選項可以由你先草擬,**列出來給使用者確認後再動手**。
- 測試密碼(預設 `0000`)。
- **要不要錄影(必問,可複選)**:用 `AskUserQuestion`、`multiSelect: true` 問「要產生哪些測試連結?」。使用者一開始就講明的話直接照做,不用再問。

  | 選項 | 說明(寫進 description) |
  |---|---|
  | 錄影版 | 開始時會請受測者分享畫面,錄下畫面 + 講話聲,結束自動下載錄影檔與 Excel |
  | 不錄影版 | 不會跳出分享畫面;仍會請求麥克風權限做放聲思考逐字稿,結束自動下載 Excel |

  團體情境的「不錄影版」完全不要求麥克風,也沒有逐字稿,說明文字要照這個改。

  **只產出有勾選的版本**(兩個都勾才產兩份),不要自作主張多產另一種。

## 2. 讓 prototype 可被測(埋兩個接點)

模型 A 靠「使用者實際操作」判定成敗,所以 prototype 要對引擎暴露兩件事:

1. **變體輸入**:prototype 接受一個 config/props,能渲染出 A/B/C 各自的設計變體。
2. **操作事件輸出**:prototype 接受一個 `onAction(action)` callback,使用者每做一個關鍵操作就吐一個事件。

定義該 prototype 自己的 Action union,例如:
```ts
export type MyAction =
  | { type: 'open-room'; roomId: string; unread: boolean }
  | { type: 'submit-form' }
```
(團體情境沒有成敗判定,第 2 點可省略。)在 prototype 對應互動處呼叫 `onAction({ type: 'open-room', ... })`。`onAction` 為 optional,base story 不傳時完全不影響行為。

## 3. 寫變體 adapter(消費端,薄薄一層)

`apps/<app>/src/ut/<name>Adapter.tsx`:
```tsx
import App, { type MyVariantConfig, type MyAction } from '../App'
import type { UTVariant } from 'ut-model-a'

export type { MyAction } from '../App'

export function myVariant(label: string, config: MyVariantConfig): UTVariant<MyAction> {
  return { label, render: ({ onAction }) => <App config={config} onAction={onAction} /> }
}
```

## 4. 個人情境:寫測試 config + story

`apps/<app>/src/ut/<name>.stories.tsx`:
```tsx
import type { Meta, StoryObj } from '@storybook/react'
import { UsabilityTest, UsabilityTestAB, type UTProject } from 'ut-model-a'
import { myVariant, type MyAction } from './<name>Adapter'

const project: UTProject<MyAction> = {
  id: '<kebab-id>',
  title: 'UT – <測試名稱>',
  goal: '<測試目標一句話>',
  instructions: [
    '這是一次易用性測試,我們測的是介面、不是你 — 沒有對錯,依直覺操作即可。',
    '過程中請盡量講出你的想法(放聲思考)。',
    '右下角會出現任務指示;請「實際完成」該操作後再按「完成,下一步」。',
  ],
  tasks: [
    {
      id: 't1',
      title: '<請受測者做的事>',
      hint: '<可選提示>',
      check: (acts) => acts.some((a) => a.type === 'open-room')
        ? { ok: true }
        : { ok: false, reason: '<為何算失敗>' },
    },
  ],
  variants: {
    A: myVariant('版本 A:<差異>', { /* config */ }),
    B: myVariant('版本 B:<差異>', { /* config */ }),
    // C: myVariant('版本 C:<差異>', { /* config */ }),
  },
}

const meta: Meta<typeof UsabilityTest> = {
  title: 'UT/<測試名稱>',
  component: UsabilityTest,
  parameters: { layout: 'fullscreen' },
}
export default meta
type Story = StoryObj<typeof UsabilityTest>

// 有勾「錄影版」才產:
export const CombinedABRecorded: Story = {
  name: '綜合測試 A→B(含結論)· 錄影',
  render: () => <UsabilityTestAB project={project} order={['A', 'B']} record />,
}
// 有勾「不錄影版」才產:
export const CombinedAB: Story = {
  name: '綜合測試 A→B(含結論)· 不錄影',
  render: () => <UsabilityTestAB project={project} order={['A', 'B']} />,
}
// 單版 story 每版只產一支;只勾「錄影版」時這裡也要加 record,其餘情況不加。
export const VersionA: Story = { name: '只測版本 A', render: () => <UsabilityTest project={project} variant="A" /> }
export const VersionB: Story = { name: '只測版本 B', render: () => <UsabilityTest project={project} variant="B" /> }
```

> 三版以上:`order` 目前是兩版綜合流程;要 A→B→C 可分別跑單版 story,或回報需求由模型 A 加多版流程(改的是引擎、發新版,不在消費端硬改)。

## 4b. (選用)在任務中安插問卷 / 開放性問題

模型 A 支援任務後(post-task)與測試後(post-test)問卷,用來收主觀感受與開放意見。v1 題型:
`singleEase`(SEQ,預設 7 點)、`writtenResponse`(開放題,可設 `minChars`)。在 config 加:

```ts
postTaskSurvey: [
  { id: 'seq', questionType: 'singleEase', prompt: '這個任務有多容易或多困難?', scalePoints: 7,
    anchors: { min: '非常困難', max: '非常容易' } },
],
postTestSurvey: [
  { id: 'like', questionType: 'writtenResponse', prompt: '這幾個版本中,哪一個比較好用?可以說說原因嗎?', required: false },
],
```
單一任務想問不同題 → 在該 `task.postTask` 放題目(覆寫 project 預設)。

建議 `postTaskSurvey` 除了 SEQ,再加一題 `writtenResponse`(選填想法輸入框),讓受測者評分後能補充說明。

指引:文案中性非引導;量表預設 7 點;**所有 `writtenResponse` 一律 `required: false` 且不要設 `minChars`(選填、不限字數)**;開放題單場建議 ≤ 1–2 題避免疲勞;`post-task` 題綁該任務、`post-test` 收整體。問卷回應會進結果頁 + Excel/文字匯出。

## 4c. 雙語 / 順序平衡 / false-easy(產出時預設套用)

- **雙語**:所有內容欄位(title / goal / instructions / task.title / hint / check 的 reason / variant.label / survey prompt)請用 `{ zh, en }` 提供。測試說明頁自帶語言切換,預設中文。引擎文字已內建 zh/en,SEQ 錨點不給就用內建雙語。
- **消除順序效應**:用 `counterbalancedOrders(variants)` 產生順序集合,每個順序做成一支綜合 story(例:A→B→C、B→C→A、C→A→B)。
- **錄影**:依第 1 步的選擇,錄影版加 `record`、不錄影版不加;兩個都勾時,每個順序各產一支錄影、一支不錄影。命名照第 4 步:錄影版的 export 加 `Recorded` 結尾,story 名稱結尾標「· 錄影」或「· 不錄影」,分享連結時才不會搞混。
- **false-easy 分析**:只要任務後問卷含 `singleEase`(SEQ),結果頁就會自動標出「做失敗卻自評偏容易」的任務 —— 不需額外設定。
- **各版本打散排序**:每個 variant 的 config 給不同的 `roomOrderSeed`(或對應你 prototype 的排序 seed),讓清單順序各版不同,避免受測者背順序。check 依 id 不依順序,所以不影響判定。
- **預計時間**:`UsabilityTest` / `UsabilityTestAB` 可傳 `estimatedMinutes`(預設 15),測試說明頁會顯示「預計作答時間約 N 分鐘」。
- **結果頁動作列**:匯出 Excel / 複製文字 / 重新測試 + 交回提醒已固定在結果頁底部(引擎內建),不需自己加。
- **結果只存在受測者本機**:引擎不會把結果送到任何後端,摘要頁自動下載 Excel(錄影版另有 webm),由受測者交回。不要加 `submit`(已停用,傳了也沒作用)。

## 4T. 團體情境:寫討論主題 + story

用 `UsabilityTestGroup`。流程:封面(日期自動帶入、人數選填、不問姓名)→ 每個版本逐題討論 → 總結討論 → 結果頁自動下載 Excel。variants 沿用第 3 步的 adapter。

`apps/<app>/src/ut/<name>Group.stories.tsx`:
```tsx
import type { Meta, StoryObj } from '@storybook/react'
import { UsabilityTestGroup, type UTGroupProject } from 'ut-model-a'
import { myVariant, type MyAction } from './<name>Adapter'

const project: UTGroupProject<MyAction> = {
  id: '<kebab-id>-group',
  title: { zh: 'UT – <測試名稱>(團體)', en: 'UT – <name> (group)' },
  goal: { zh: '<這場討論要得到什麼結論>', en: '…' },
  topics: [
    {
      id: 'topic1',
      title: { zh: '<主持人要打開 / 展示哪段畫面>', en: '…' },
      hint: { zh: '<給主持人的操作或追問提示,可省略>', en: '…' },
      questions: [
        {
          id: 'q1',
          prompt: { zh: '看到這個畫面,大家的感覺比較接近哪些?', en: '…' },
          options: [
            { id: 'clear', label: { zh: '一眼就知道要點哪裡', en: '…' } },
            { id: 'lost', label: { zh: '找不到下一步在哪裡', en: '…' }, description: { zh: '<可省略的補充>', en: '…' } },
          ],
        },
      ],
    },
  ],
  // 全部版本看完後才問的題目(可省略)。
  wrapUp: [
    {
      id: 'pick',
      prompt: { zh: '整體來說,哪個版本比較適合我們的產品?', en: '…' },
      options: [
        { id: 'A', label: { zh: '版本 A:<差異>', en: '…' } },
        { id: 'B', label: { zh: '版本 B:<差異>', en: '…' } },
        { id: 'same', label: { zh: '差不多', en: '…' } },
      ],
    },
  ],
  variants: { A: myVariant('<差異>', { /* config */ }), B: myVariant('<差異>', { /* config */ }) },
}

const meta: Meta<typeof UsabilityTestGroup> = {
  title: 'UT/<測試名稱>(團體)',
  component: UsabilityTestGroup,
  parameters: { layout: 'fullscreen' },
}
export default meta
type Story = StoryObj<typeof UsabilityTestGroup>

// 有勾「錄影版」才產:
export const GroupRecorded: Story = { name: '團體測試 · 錄影', render: () => <UsabilityTestGroup project={project} order={['A', 'B']} record /> }
// 有勾「不錄影版」才產:
export const Group: Story = { name: '團體測試 · 不錄影', render: () => <UsabilityTestGroup project={project} order={['A', 'B']} /> }
```

規則:
- **每一題都是可複選的選項卡片**,不要放量表、評分或 `writtenResponse`(型別也不支援)。
- **不要自己加「其他」**:引擎會自動附加,每張卡片也都內建附註。純開放題就把 `options` 留空陣列,只會出現「其他」。
- 選項每題 3–5 個、彼此不重疊,**正面與負面數量相當**,寫具體感受或行為,不寫「很好 / 不好」。
- 每個主題至少一題;整場(主題題數 × 版本數 + 總結)建議 12 題以內。
- 每個版本都會問同一組主題,結果頁與 Excel 會把同一題的各版本排在一起比較。
- 通常一場會議只需要一個順序;使用者說會辦多場,才用 `counterbalancedOrders` 讓各場順序不同。
- 封面內建主持須知,只有這場特有的提醒才寫進 `instructions`(可省略)。
- `estimatedMinutes` 預設 30,依題數調整。

## 5. 驗證

- `npm run typecheck` 綠
- `npm run storybook` → 打開 `UT/<測試名稱>` → 走完 intro → 任務 → 結果頁
- (個人)任務 `check` 要對著「真的做對的操作」回 `ok:true`,光按完成不該成功
- (團體)勾選、附註、「其他」都填一次,按「上一步」回去內容還在,結果頁與 Excel 都看得到

## 6. 修改任務

任務、主題、目標、變體都在消費端的 `*.stories.tsx` / `*Adapter.tsx`,隨時可改 —— 改 config 不動引擎。引擎要升級時 `npm update ut-model-a`。
