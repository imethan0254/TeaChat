// ════════════════════════════════════════════════════════════════════════════
// Usability-testing 模型 A(可重用引擎,單檔):型別 + 雙語(zh/en)+ 懸浮任務面板 +
// 單版/多版流程 + 問卷 + 摘要頁(自動下載 Excel / 螢幕錄影 + toast)。版本鎖定、不給
// 消費端改 —— 消費端只提供 UTProject,引擎負責其餘全部。
//
//  - 任務成功/失敗由「使用者實際操作」判定(prototype 透過 onAction 吐事件)。
//  - 雙語:測試說明頁可切語言(預設中文);所有引擎文字 + 消費端用 Localized 提供的內容
//    皆隨語言切換。語言在 intro 選定,整場固定。
//  - 摘要頁:標記「做失敗卻自評偏容易」的任務(false-easy,值得分析)。
//  - 多版本綜合流程 + counterbalancedOrders() 產生消除順序效應的測試順序。
//  - 兩種情境:個人(UsabilityTest / UsabilityTestAB)與團體(UsabilityTestGroup,主持人操作)。
//
//  樣式:外部專案的 Tailwind 不掃 node_modules,只有 DS 原始碼也用到的 class 會被產生。
//  罕見的值(z-[…]、w-[…]、shadow-lg、mt-5…)一律寫 inline style,否則到外部專案會跑版。
//  inline 的語意色用 var(--primary)、var(--info-subtle) 這層;var(--color-…) 只有灰階(neutral)在外部專案有定義。
// ════════════════════════════════════════════════════════════════════════════
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button, Checkbox, Input, NumberInput, Textarea, ProgressBar, TooltipProvider } from '@qijenchen/design-system'
import {
  ClipboardList, Target, Info, FileSpreadsheet, ClipboardCopy, RotateCcw, Check, ArrowRight,
  GripVertical, Move, ChevronDown, ChevronUp, CheckCircle2, XCircle, Mic, Lock, AlertTriangle, Languages, Clock,
  CalendarDays, PencilLine, Video, VideoOff, type LucideIcon,
} from 'lucide-react'

// ── i18n:語言 + 可在地化字串 ───────────────────────────────────────────────
export type Lang = 'zh' | 'en'
/** 消費端文字可給單一字串(不分語言)或 { zh, en } 雙語。 */
export type Localized = string | { zh?: string; en?: string }
function L(v: Localized | undefined | null, lang: Lang): string {
  if (v == null) return ''
  if (typeof v === 'string') return v
  return v[lang] ?? v.zh ?? v.en ?? ''
}

const LangCtx = createContext<Lang>('zh')
const useLang = () => useContext(LangCtx)
/** 引擎最外層:語言 + DS 的 icon 按鈕所需的 TooltipProvider(消費端不一定有)。 */
function EngineRoot({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <TooltipProvider><LangCtx.Provider value={lang}>{children}</LangCtx.Provider></TooltipProvider>
}

// 引擎自身的 UI 文字表(chrome)。
const CHROME = {
  zh: {
    langName: '中文',
    // password gate
    pwTitle: '請輸入測試密碼', pwDesc: '此測試內容受密碼保護,僅供受邀者進行。',
    pwPlaceholder: '請輸入密碼', pwError: '密碼錯誤,請再試一次。', pwEnter: '進入測試',
    // intro
    goal: '測試目標', instructions: '測試須知',
    micNote: '開始後會請求麥克風權限,用於自動把你的「放聲思考」轉成逐字稿(可拒絕,拒絕則不錄音)。',
    envCaveat: '注意:特定環境(部分瀏覽器 / 裝置 / 權限或網路設定)可能無法使用畫面錄製或錄音功能。',
    recNote: '開始後會請你分享畫面以錄製測試過程(畫面 + 你的講話聲),結束自動下載。',
    nameLabel: '請輸入你的姓名', namePlaceholder: '例如:王小明',
    emailLabel: '公司 email', emailPlaceholder: '例如:xioming@abc.com',
    startBtn: '確認並開始測試',
    noteSingle: (n: number) => <>本次共 <b>{n}</b> 項任務,進行中右下角會出現任務指示框。<b>必須實際完成</b>指定操作才算成功。</>,
    noteCombined: (k: number, label: string, n: number) => <>你會<b>依序體驗 {k} 個版本({label})</b>,每版各 <b>{n}</b> 項任務。全部完成後會看到各版比較與綜合結論。</>,
    badgeSingle: (v: string) => `Usability Test · 版本 ${v}`,
    badgeCombined: (o: string) => `Usability Test · 綜合測試 ${o}`,
    version: '版本',
    estTime: (m: number) => `預計作答時間約 ${m} 分鐘`,
    // task panel
    taskTitle: '任務指示', taskHintDefault: '完成上述操作後再按下方按鈕;未實際完成會記為「失敗」。',
    dragHint: '視窗擋到操作畫面?按住這個圖示,用滑鼠拖曳就能移動這個任務指示視窗。', dragHintGot: '知道了',
    finishSee: '完成並查看結果', doneNext: '完成,下一步', expand: '展開', collapse: '收合',
    // floating status
    recording: '錄音中', notRecording: '未錄音', unsupported: '不支援',
    // survey
    postTaskBadge: (n: number) => `任務 ${n} 後問卷`, postTaskTitle: '完成了!請回答幾個問題', postTaskSubmit: '送出,繼續', backToTask: '尚未完成?返回任務繼續操作',
    postTestBadge: '測試結束問卷', postTestTitle: '最後幾個整體問題', postTestSubmit: '送出並查看結果',
    submit: '送出', anchorMin: '非常困難', anchorMax: '非常容易', writePlaceholder: '請輸入你的想法…',
    charOk: (n: number) => `已達最低字數(${n} 字)`, charNeed: (min: number, diff: number) => `至少 ${min} 字,還差 ${diff} 字`,
    pts: (n: number) => `${n} 分`, blank: '(未填)',
    // results
    resultBadgeSingle: (v: string) => `測試結果 · 版本 ${v}`,
    resultBadgeCombined: (l: string) => `綜合測試結果 · 版本 ${l}`,
    successRate: (s: number, t: number) => `任務成功率(${s} / ${t} 成功)`,
    tester: '測試者', date: '測試日期', duration: '耗時', durationVal: (m: number) => `約 ${m} 分鐘`,
    taskSummary: '任務 Summary', success: '成功', fail: '失敗', failReason: '失敗原因',
    perVariant: (v: string) => `版本 ${v} 逐項`,
    successOf: (s: number, t: number) => `${s}/${t} 成功`,
    // false-easy
    falseEasyHeading: '⚠ 值得分析:做失敗卻自評偏容易的任務',
    falseEasyDesc: '以下任務受測者其實「沒有完成」,卻在難易度給了偏「容易」的分數 —— 代表他可能誤以為自己輕鬆做到了。這種「自覺容易但實際失敗」最值得深入訪談。',
    falseEasyItem: (title: string, score: number, max: number) => `${title} — 自評 ${score}/${max}(偏容易)但實際失敗`,
    falseEasyExcel: '值得分析(做失敗卻自評容易)',
    // transcript
    digestLabel: '自動重點(關鍵字擷取,非 AI):', digestNone: '(未擷取到明顯關鍵字,請見完整逐字稿)',
    transcriptExpand: (n: number) => `展開完整逐字稿(${n} 字)`, transcriptCollapse: '收合完整逐字稿',
    transcriptNone: '(無逐字稿:未授權麥克風或瀏覽器不支援語音轉文字)',
    transcriptTitleSingle: '放聲思考逐字稿', transcriptTitle: (v: string) => `版本 ${v} 放聲思考逐字稿`,
    // export bar
    exportExcel: '匯出 Excel', copyText: '複製文字檔', copied: '已複製', restart: '重新測試',
    // notices
    noticeSingleTitle: '把結果交回給研究人員', noticeSingleDesc: '可匯出 Excel 或複製純文字,貼到你們彙整結果的試算表 / 文件。',
    noticeCombinedTitle: '把綜合結果交回給研究人員', noticeCombinedDesc: '可匯出 Excel(含各版逐項比較、結論、逐字稿、問卷)或複製純文字。',
    // interstitial
    variantDone: (v: string, i: number, n: number) => `版本 ${v} 完成(${i}/${n})`,
    nextUp: (v: string) => `接下來進行版本 ${v}`,
    interBody: (done: string, next: string) => `版本 ${done} 的任務已完成。按下方按鈕,用同樣的方式完成版本 ${next} 的任務。`,
    startVariant: (v: string) => `開始版本 ${v} 測試`,
    // survey sections
    surveyHeadingSingle: '問卷回饋', surveyHeading: (v: string) => `版本 ${v} 問卷回饋`,
    surveyTaskLabel: (t: string) => `任務:${t}`, surveyPostTest: '整場結束問卷',
    // conclusions
    concludeSame: (m: number, t: number) => `各版本任務成功數相同(各 ${m}/${t})。建議再參考完成耗時與受測者主觀回饋來判斷。`,
    concludeTie: (names: string, m: number, t: number, rate: number) => `${names} 並列最高(${m}/${t},${rate}%);其餘版本較低,可再用耗時 / 回饋區分。`,
    concludeBest: (v: string, label: string, rate: number, s: number, t: number, others: string) => `版本 ${v}(${label})任務成功率最高:${rate}%(${s}/${t}),優於 ${others},整體易用性表現最佳。`,
    taNone: '本次未取得放聲思考逐字稿(未授權麥克風或瀏覽器不支援)。',
    taPrefix: '放聲思考重點 — ', taNoKey: '(無明顯關鍵反饋)',
    // toasts
    toastExcel: '測試結果 Excel 已下載到你的下載資料夾',
    toastRecProcessing: '螢幕錄影處理中,完成後會自動下載…',
    toastRecDone: '螢幕錄影已下載到你的下載資料夾',
    // excel/text headers
    xName: '測試名稱', xTester: '測試者', xVersion: '版本', xDate: '測試日期', xDurationMin: '耗時(分)',
    xRate: '任務達成率', xTask: '任務', xResult: '結果', xReason: '失敗原因', xDigest: '放聲思考重點',
    xTranscript: '放聲思考逐字稿', xConclusion: '綜合結論', xTaNote: '放聲思考摘要',
    xCategory: '類別', xQuestion: '題目', xAnswer: '作答', xSurveyTask: (t: string) => `問卷 · ${t}`, xSurveyPost: '問卷 · 整場結束',
    xPerCompare: '逐項比較:', xTaskResults: '任務結果:', xRateOf: (v: string, label: string, rate: number, s: number, t: number) => `版本 ${v}(${label})達成率:${rate}% (${s}/${t})`,
    none: '(無)',
    // 團體易用性測試(主持人操作)
    grpBadge: (o: string) => `團體易用性測試 · 版本 ${o}`,
    grpEstTime: (m: number) => `預計進行約 ${m} 分鐘`,
    grpRulesTitle: '主持須知',
    grpRules: [
      '全程由主持人一人操作畫面,並代大家勾選與記錄意見。',
      '每一題先讓大家看過畫面、各自想一下,再輪流發言,避免被第一個意見帶著走。',
      '選項可以複選;需要補充時寫在卡片的「附註」,沒有合適的選項就寫在「其他」。',
      '隨時可以回上一步修改,已經填的內容會保留。',
    ],
    grpRecNote: '開始後會請你分享畫面,錄下畫面與現場聲音,結束自動下載。請先取得所有與會者同意。',
    grpNoRecNote: '這場測試不錄影、不錄音,只會留下主持人勾選與填寫的內容。',
    grpHeadcount: '參與人數(選填,不含主持人)', grpHeadcountPh: '例如:6', grpPeople: (n: number) => `${n} 人`,
    grpStart: '開始團體測試',
    grpPanel: '主持面板',
    grpDragHint: '面板擋到畫面?按住這個圖示,用滑鼠拖曳就能移動主持面板;也可以按右上角的箭頭收合。',
    grpTopic: (i: number, n: number) => `主題 ${i} / ${n}`,
    grpMulti: '可複選', grpPicked: (n: number) => `已選 ${n} 項`,
    grpNote: '附註', grpNoteFor: (o: string) => `「${o}」的附註`, grpNotePh: '寫下大家的意見…',
    grpOther: '其他', grpOtherDesc: '大家提到、但上面沒有的意見', grpOtherPh: '寫下其他意見…',
    grpBack: '上一步', grpNext: '下一步',
    grpInterBody: (v: string) => `接著用同樣的問題,帶大家討論版本 ${v}。`,
    grpWrapUp: '總結討論',
    grpResultBadge: (o: string) => `團體測試結果 · 版本 ${o}`,
    grpNonePicked: '(沒有勾選)', grpUnpicked: '未勾選', grpEdit: '返回修改',
    grpNoticeTitle: '討論結果已下載成 Excel', grpNoticeDesc: '可以再匯出一次,或複製文字貼到會議記錄。',
    xType: '測試情境', xTypeGroup: '團體易用性測試(主持人操作)', xOrder: '版本順序', xHeadcount: '參與人數(不含主持人)',
    xTopic: '主題', xOption: '選項', xPicked: '已勾選', xNote: '附註',
  },
  en: {
    langName: 'English',
    pwTitle: 'Enter test password', pwDesc: 'This test is password-protected and for invited participants only.',
    pwPlaceholder: 'Password', pwError: 'Wrong password, please try again.', pwEnter: 'Enter',
    goal: 'Goal', instructions: 'Instructions',
    micNote: 'You will be asked for microphone access, used to auto-transcribe your think-aloud (you may decline; declining means no recording).',
    envCaveat: 'Note: some environments (certain browsers / devices / permission or network settings) may not support screen or audio recording.',
    recNote: 'You will be asked to share your screen to record the session (screen + your voice); it downloads automatically when you finish.',
    nameLabel: 'Enter your name', namePlaceholder: 'e.g. Wang Xiaoming',
    emailLabel: 'Company email', emailPlaceholder: 'e.g. xioming@abc.com',
    startBtn: 'Confirm & start',
    noteSingle: (n: number) => <>This test has <b>{n}</b> task(s). A task panel appears at the bottom-right while testing. You <b>must actually complete</b> the action for it to count as success.</>,
    noteCombined: (k: number, label: string, n: number) => <>You will <b>go through {k} versions in order ({label})</b>, <b>{n}</b> task(s) each. After all are done you'll see a per-version comparison and overall conclusion.</>,
    badgeSingle: (v: string) => `Usability Test · Version ${v}`,
    badgeCombined: (o: string) => `Usability Test · Combined ${o}`,
    version: 'Version',
    estTime: (m: number) => `Estimated time: about ${m} minutes`,
    taskTitle: 'Task', taskHintDefault: 'Finish the action above, then press the button below; not actually completing it is recorded as "fail".',
    dragHint: 'Panel blocking the screen? Press and hold this icon and drag with your mouse to move this task panel.', dragHintGot: 'Got it',
    finishSee: 'Finish & see results', doneNext: 'Done, next', expand: 'Expand', collapse: 'Collapse',
    recording: 'Recording', notRecording: 'Not recording', unsupported: 'Unsupported',
    postTaskBadge: (n: number) => `Post-task ${n} survey`, postTaskTitle: 'Done! A few quick questions', postTaskSubmit: 'Submit & continue', backToTask: 'Not done yet? Back to the task',
    postTestBadge: 'Post-test survey', postTestTitle: 'A few final questions', postTestSubmit: 'Submit & see results',
    submit: 'Submit', anchorMin: 'Very difficult', anchorMax: 'Very easy', writePlaceholder: 'Type your thoughts…',
    charOk: (n: number) => `Minimum reached (${n} chars)`, charNeed: (min: number, diff: number) => `At least ${min} chars, ${diff} more to go`,
    pts: (n: number) => `${n} pts`, blank: '(blank)',
    resultBadgeSingle: (v: string) => `Result · Version ${v}`,
    resultBadgeCombined: (l: string) => `Combined result · Version ${l}`,
    successRate: (s: number, t: number) => `Task success rate (${s} / ${t} passed)`,
    tester: 'Tester', date: 'Date', duration: 'Duration', durationVal: (m: number) => `~${m} min`,
    taskSummary: 'Task summary', success: 'Success', fail: 'Fail', failReason: 'Reason',
    perVariant: (v: string) => `Version ${v} — per task`,
    successOf: (s: number, t: number) => `${s}/${t} passed`,
    falseEasyHeading: '⚠ Worth analysing: failed but rated easy',
    falseEasyDesc: 'For the tasks below the participant did NOT complete the task, yet rated it toward the "easy" end — meaning they may have falsely believed they succeeded. These "felt easy but actually failed" cases are the most worth a follow-up interview.',
    falseEasyItem: (title: string, score: number, max: number) => `${title} — self-rated ${score}/${max} (leaning easy) but actually failed`,
    falseEasyExcel: 'Worth analysing (failed but rated easy)',
    digestLabel: 'Auto highlights (keyword extraction, not AI):', digestNone: '(No obvious keywords; see full transcript)',
    transcriptExpand: (n: number) => `Show full transcript (${n} chars)`, transcriptCollapse: 'Hide full transcript',
    transcriptNone: '(No transcript: mic not granted or speech-to-text unsupported)',
    transcriptTitleSingle: 'Think-aloud transcript', transcriptTitle: (v: string) => `Version ${v} think-aloud transcript`,
    exportExcel: 'Export Excel', copyText: 'Copy text', copied: 'Copied', restart: 'Restart',
    noticeSingleTitle: 'Hand the result back to the researcher', noticeSingleDesc: 'Export Excel or copy plain text into your results spreadsheet / doc.',
    noticeCombinedTitle: 'Hand the combined result back to the researcher', noticeCombinedDesc: 'Export Excel (per-version comparison, conclusion, transcript, survey) or copy plain text.',
    variantDone: (v: string, i: number, n: number) => `Version ${v} done (${i}/${n})`,
    nextUp: (v: string) => `Next: Version ${v}`,
    interBody: (done: string, next: string) => `Version ${done} is done. Press below to complete Version ${next} the same way.`,
    startVariant: (v: string) => `Start Version ${v}`,
    surveyHeadingSingle: 'Survey feedback', surveyHeading: (v: string) => `Version ${v} survey feedback`,
    surveyTaskLabel: (t: string) => `Task: ${t}`, surveyPostTest: 'Post-test survey',
    concludeSame: (m: number, t: number) => `All versions had the same number of passes (${m}/${t} each). Consider completion time and subjective feedback to decide.`,
    concludeTie: (names: string, m: number, t: number, rate: number) => `${names} tied highest (${m}/${t}, ${rate}%); others were lower — use time / feedback to differentiate.`,
    concludeBest: (v: string, label: string, rate: number, s: number, t: number, others: string) => `Version ${v} (${label}) had the highest success rate: ${rate}% (${s}/${t}), ahead of ${others} — best overall usability.`,
    taNone: 'No think-aloud transcript captured (mic not granted or unsupported).',
    taPrefix: 'Think-aloud highlights — ', taNoKey: '(no clear feedback)',
    toastExcel: 'Result Excel downloaded to your Downloads folder',
    toastRecProcessing: 'Processing screen recording, it will download automatically…',
    toastRecDone: 'Screen recording downloaded to your Downloads folder',
    xName: 'Test name', xTester: 'Tester', xVersion: 'Version', xDate: 'Date', xDurationMin: 'Duration (min)',
    xRate: 'Success rate', xTask: 'Task', xResult: 'Result', xReason: 'Reason', xDigest: 'Think-aloud highlights',
    xTranscript: 'Think-aloud transcript', xConclusion: 'Conclusion', xTaNote: 'Think-aloud summary',
    xCategory: 'Category', xQuestion: 'Question', xAnswer: 'Answer', xSurveyTask: (t: string) => `Survey · ${t}`, xSurveyPost: 'Survey · Post-test',
    xPerCompare: 'Per-task comparison:', xTaskResults: 'Task results:', xRateOf: (v: string, label: string, rate: number, s: number, t: number) => `Version ${v} (${label}) rate: ${rate}% (${s}/${t})`,
    none: '(none)',
    grpBadge: (o: string) => `Group usability test · Version ${o}`,
    grpEstTime: (m: number) => `Planned time: about ${m} minutes`,
    grpRulesTitle: 'For the facilitator',
    grpRules: [
      'You operate the screen throughout, and record selections and comments for the group.',
      'For each question, let everyone look and think on their own first, then go round the room, so the first opinion does not steer the rest.',
      'Several options can be selected. Add details in a card\'s note; if nothing fits, use "Other".',
      'You can go back at any time; everything you entered is kept.',
    ],
    grpRecNote: 'You will be asked to share your screen to record the screen and the room audio; it downloads automatically at the end. Get everyone\'s consent first.',
    grpNoRecNote: 'No video or audio is recorded; only what the facilitator selects and types is kept.',
    grpHeadcount: 'Number of participants (optional, excluding facilitator)', grpHeadcountPh: 'e.g. 6', grpPeople: (n: number) => `${n}`,
    grpStart: 'Start group test',
    grpPanel: 'Facilitator panel',
    grpDragHint: 'Panel blocking the screen? Press and hold this icon and drag to move it, or collapse it with the arrow at the top right.',
    grpTopic: (i: number, n: number) => `Topic ${i} / ${n}`,
    grpMulti: 'Select all that apply', grpPicked: (n: number) => `${n} selected`,
    grpNote: 'Note', grpNoteFor: (o: string) => `Note for "${o}"`, grpNotePh: 'What did the group say?',
    grpOther: 'Other', grpOtherDesc: 'Anything the options above do not cover', grpOtherPh: 'Type other comments…',
    grpBack: 'Back', grpNext: 'Next',
    grpInterBody: (v: string) => `Next, discuss Version ${v} with the same questions.`,
    grpWrapUp: 'Wrap-up',
    grpResultBadge: (o: string) => `Group test result · Version ${o}`,
    grpNonePicked: '(nothing selected)', grpUnpicked: 'not selected', grpEdit: 'Back to edit',
    grpNoticeTitle: 'The discussion was downloaded as Excel', grpNoticeDesc: 'Export it again, or copy the text into your meeting notes.',
    xType: 'Scenario', xTypeGroup: 'Group usability test (facilitator-operated)', xOrder: 'Version order', xHeadcount: 'Participants (excluding facilitator)',
    xTopic: 'Topic', xOption: 'Option', xPicked: 'Selected', xNote: 'Note',
  },
} as const
type Chrome = typeof CHROME['zh']
function tr(lang: Lang): Chrome { return CHROME[lang] as Chrome }

// ── 型別(對外契約)─────────────────────────────────────────────────────────
export type UTaskResult = 'success' | 'fail'

// ── 問卷(survey)— 任務後 / 測試後安插主觀回饋與開放性問題 ────────────────────
export type SurveyQuestion =
  | {
      id: string
      questionType: 'singleEase'
      prompt: Localized
      /** 量表點數,預設 7。可覆寫為 5。 */
      scalePoints?: number
      /** 兩端錨點文案,預設 非常困難 / 非常容易。 */
      anchors?: { min: Localized; max: Localized }
      required?: boolean
    }
  | {
      id: string
      questionType: 'writtenResponse'
      prompt: Localized
      minChars?: number
      placeholder?: Localized
      required?: boolean
    }

/** 受測者對單一題目的作答。scale 類 value 為 number;開放題為 string。 */
export type SurveyAnswer = {
  questionId: string
  questionType: SurveyQuestion['questionType']
  prompt: string
  value: number | string
  /** singleEase:量表上限(供「做失敗卻自評容易」分析用)。 */
  scaleMax?: number
}

/** @deprecated 引擎不再把結果送到任何後端;保留型別只為了讓舊設定不會編譯失敗。 */
export type SubmitConfig = { url: string; headers?: Record<string, string> }

/** 單一任務。check 依「任務進行期間累積的操作」判定成功與否。 */
export type UTask<A = unknown> = {
  id: string
  title: Localized
  hint?: Localized
  check: (actions: A[]) => { ok: boolean; reason?: Localized }
  /** 此任務完成後彈出的問卷;未設則沿用 project.postTaskSurvey。 */
  postTask?: SurveyQuestion[]
}

/** 單一版本。render 把消費端 prototype 渲染出來,並透過 onAction 把操作吐回引擎。 */
export type UTVariant<A = unknown> = {
  label: Localized
  render: (api: { onAction: (action: A) => void }) => ReactNode
}

/** 一個完整測試專案的定義。 */
export type UTProject<A = unknown> = {
  id: string
  title: Localized
  goal: Localized
  instructions: Localized[]
  tasks: UTask<A>[]
  variants: Record<string, UTVariant<A>>
  postTaskSurvey?: SurveyQuestion[]
  postTestSurvey?: SurveyQuestion[]
}

// ── 團體易用性測試(會議中由主持人一人操作、代大家勾選)的設定 ───────────────────
/** 一張選項卡片。「其他」由引擎自動附加,不用自己列。 */
export type GroupOption = { id: string; label: Localized; description?: Localized }
/** 一題一律是可複選的選項卡片,每張卡片都能寫附註(不支援量表)。 */
export type GroupQuestion = { id: string; prompt: Localized; options: GroupOption[] }
/** 一個討論主題:主持人先帶大家看某段畫面,再逐題討論。至少要有一題。 */
export type GroupTopic = {
  id: string
  /** 主持人要展示什麼。 */
  title: Localized
  /** 給主持人的操作 / 追問提示。 */
  hint?: Localized
  questions: GroupQuestion[]
}
/** 團體測試的定義。variants 與個人測試共用同一種 adapter。 */
export type UTGroupProject<A = unknown> = {
  id: string
  title: Localized
  goal: Localized
  /** 補充的主持須知,接在引擎內建的須知後面。 */
  instructions?: Localized[]
  /** 每個版本都會用同一組主題討論一次。 */
  topics: GroupTopic[]
  /** 全部版本看完後的總結問題。 */
  wrapUp?: GroupQuestion[]
  variants: Record<string, UTVariant<A>>
}

/** 取某任務的任務後問卷:task 層覆寫優先,否則用 project 預設。 */
function postTaskQuestionsFor<A>(project: UTProject<A>, task: UTask<A>): SurveyQuestion[] {
  return task.postTask ?? project.postTaskSurvey ?? []
}

/**
 * 產生「消除順序效應(order bias)」的測試順序集合 —— cyclic Latin square:
 * 每個版本在每個位置各出現一次。例:['A','B'] → [['A','B'],['B','A']];
 * ['A','B','C'] → [['A','B','C'],['B','C','A'],['C','A','B']]。把每個順序各做成一支綜合 story。
 */
export function counterbalancedOrders(variants: string[]): string[][] {
  const n = variants.length
  if (n <= 1) return [variants.slice()]
  return Array.from({ length: n }, (_, i) => variants.map((_, j) => variants[(i + j) % n]))
}

type TaskOutcome = { id: string; title: string; result: UTaskResult; reason?: string }
type VariantRun = {
  variant: string
  variantLabel: string
  outcomes: TaskOutcome[]
  successCount: number
  total: number
  rate: number
  startedAt: Date
  finishedAt: Date
  transcript: string
  taskSurveys: { taskId: string; taskTitle: string; answers: SurveyAnswer[] }[]
}

// ── 樣式常數(寫 inline 的原因見檔頭)───────────────────────────────────────────
const SHADOW = '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)'
const Z = { panel: 1000, coach: 1001, overlay: 1100, bar: 1200, toast: 1300 }

// ── 小色票 chip ────────────────────────────────────────────────────────────
type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'error'
const TONE: Record<Tone, { bg: string; fg: string }> = {
  neutral: { bg: 'var(--color-neutral-3)', fg: 'var(--color-neutral-8)' },
  info: { bg: 'var(--info-subtle)', fg: 'var(--info-text)' },
  success: { bg: 'var(--success-subtle)', fg: 'var(--success-text)' },
  warning: { bg: 'var(--warning-subtle)', fg: 'var(--warning-text)' },
  error: { bg: 'var(--error-subtle)', fg: 'var(--error-text)' },
}
function Chip({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 ${className ?? ''}`}
      style={{ borderRadius: 4, whiteSpace: 'nowrap', backgroundColor: TONE[tone].bg, color: TONE[tone].fg, fontSize: 11, fontWeight: 600, lineHeight: '130%' }}
    >
      {children}
    </span>
  )
}

// ── 工具:時間、Excel 匯出、複製、Blob 下載 ─────────────────────────────────
function fmtDateTime(d: Date) {
  const p = (n: number) => n.toString().padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
function fmtDate(d: Date) { return fmtDateTime(d).slice(0, 10) }
function durationMin(a: Date, b: Date) {
  return Math.max(1, Math.round((b.getTime() - a.getTime()) / 60000))
}
function downloadExcel(filename: string, rows: (string | number)[][]) {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  // 手寫內容:換行接成同一格;標成文字格式(Excel 看 mso-number-format、LibreOffice 看 sdnum),
  // 以「-」「=」開頭才不會被當成公式。
  const cell = (c: string | number) => typeof c === 'number'
    ? `<td>${c}</td>`
    : `<td style="mso-number-format:'\\@'" sdnum="0;0;@">${esc(c.trim().replace(/\s*\n\s*/g, ' / '))}</td>`
  const body = rows.map((r) => `<tr>${r.map(cell).join('')}</tr>`).join('')
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"/></head><body><table border="1">${body}</table></body></html>`
  const blob = new Blob(['﻿', html], { type: 'application/vnd.ms-excel;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
async function copyToClipboard(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true } catch { return false }
}
function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

// ── 螢幕錄製:畫面(getDisplayMedia)+ 麥克風(getUserMedia)混音 → webm ─────
function pickRecorderMime(): { mimeType: string } | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined
  for (const t of ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']) {
    if (MediaRecorder.isTypeSupported(t)) return { mimeType: t }
  }
  return undefined
}
type ScreenRecorder = { started: boolean; start: () => Promise<void>; stop: () => Promise<Blob | null> }
function useScreenRecorder(): ScreenRecorder {
  const startedRef = useRef(false)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const streamsRef = useRef<MediaStream[]>([])
  const audioCtxRef = useRef<AudioContext | null>(null)
  const [started, setStarted] = useState(false)

  function cleanup() {
    streamsRef.current.forEach((s) => s.getTracks().forEach((t) => t.stop()))
    streamsRef.current = []
    try { audioCtxRef.current?.close() } catch { /* ignore */ }
    audioCtxRef.current = null
    recorderRef.current = null
  }

  async function start() {
    if (startedRef.current) return
    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined
    if (!md?.getDisplayMedia) return
    try {
      const display = await md.getDisplayMedia({ video: true, audio: true })
      streamsRef.current.push(display)
      let mic: MediaStream | null = null
      try { mic = await md.getUserMedia({ audio: true }); streamsRef.current.push(mic) } catch { /* mic 可選 */ }

      const videoTrack = display.getVideoTracks()[0]
      const audioInputs = [...display.getAudioTracks(), ...(mic ? mic.getAudioTracks() : [])]
      const tracks: MediaStreamTrack[] = [videoTrack]
      if (audioInputs.length === 1) {
        tracks.push(audioInputs[0])
      } else if (audioInputs.length > 1) {
        const Ctx: typeof AudioContext = (window as any).AudioContext || (window as any).webkitAudioContext
        const ctx = new Ctx()
        audioCtxRef.current = ctx
        const dest = ctx.createMediaStreamDestination()
        audioInputs.forEach((t) => ctx.createMediaStreamSource(new MediaStream([t])).connect(dest))
        tracks.push(dest.stream.getAudioTracks()[0])
      }

      const rec = new MediaRecorder(new MediaStream(tracks), pickRecorderMime())
      chunksRef.current = []
      rec.ondataavailable = (e) => { if (e.data && e.data.size) chunksRef.current.push(e.data) }
      rec.start()
      recorderRef.current = rec
      startedRef.current = true
      setStarted(true)
    } catch {
      cleanup()
    }
  }

  function stop(): Promise<Blob | null> {
    return new Promise((resolve) => {
      const rec = recorderRef.current
      if (!rec || rec.state === 'inactive') { cleanup(); resolve(null); return }
      rec.onstop = () => {
        const blob = chunksRef.current.length
          ? new Blob(chunksRef.current, { type: chunksRef.current[0].type || 'video/webm' })
          : null
        cleanup()
        resolve(blob)
      }
      try { rec.stop() } catch { cleanup(); resolve(null) }
    })
  }

  useEffect(() => () => cleanup(), [])
  return { started, start, stop }
}

// ── 輕量 toast(底部置中堆疊,自動消失;不放按鈕)────────────────────────────
type ToastMsg = { id: number; text: string }
function ToastHost({ toasts }: { toasts: ToastMsg[] }) {
  if (!toasts.length) return null
  return (
    <div className="fixed flex flex-col items-stretch gap-2" style={{ zIndex: Z.toast, bottom: 112, left: '50%', transform: 'translateX(-50%)', width: 'min(92vw, 420px)' }}>
      {toasts.map((t) => (
        <div key={t.id} className="flex items-center gap-2 rounded-lg border border-neutral-5 bg-surface px-4 py-2.5" style={{ fontSize: 13, boxShadow: SHADOW }}>
          <Check size={16} className="shrink-0" style={{ color: 'var(--success-text)' }} />
          <span className="text-neutral-9">{t.text}</span>
        </div>
      ))}
    </div>
  )
}

// 到摘要頁自動交付:① 立即匯出 Excel ② 螢幕錄影 blob 就緒後下載 ③ 各自跳 toast。只存到受測者本機,不送後端。
function useAutoDeliver(opts: { excel: () => void; recordingBase: string; recording: boolean; recordingBlob: Blob | null; lang: Lang }): ToastMsg[] {
  const t = tr(opts.lang)
  const [toasts, setToasts] = useState<ToastMsg[]>([])
  const idRef = useRef(0)
  const excelOnceRef = useRef(false)
  const recOnceRef = useRef(false)
  function push(text: string) {
    const id = ++idRef.current
    setToasts((p) => [...p, { id, text }])
    setTimeout(() => setToasts((p) => p.filter((x) => x.id !== id)), 6000)
  }
  useEffect(() => {
    if (excelOnceRef.current) return
    excelOnceRef.current = true
    try { opts.excel() } catch { /* ignore */ }
    push(t.toastExcel)
    if (opts.recording) push(t.toastRecProcessing)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!opts.recordingBlob || recOnceRef.current) return
    recOnceRef.current = true
    downloadBlob(opts.recordingBlob, `${opts.recordingBase}.webm`)
    push(t.toastRecDone)
  }, [opts.recordingBlob]) // eslint-disable-line react-hooks/exhaustive-deps
  return toasts
}

// ── 放聲思考逐字稿:瀏覽器 Web Speech API ───────────────────────────────────
type ThinkAloud = {
  supported: boolean
  recording: boolean
  interim: string
  error: string | null
  start: () => void
  stop: () => string
}
function useThinkAloud(lang: Lang): ThinkAloud {
  const SR: any = typeof window !== 'undefined'
    ? ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)
    : null
  const supported = !!SR
  const recRef = useRef<any>(null)
  const finalRef = useRef<string>('')
  const activeRef = useRef(false)
  const [recording, setRecording] = useState(false)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState<string | null>(null)

  function start() {
    if (!supported || recRef.current) return
    finalRef.current = ''
    const rec = new SR()
    rec.lang = lang === 'en' ? 'en-US' : 'zh-TW'
    rec.continuous = true
    rec.interimResults = true
    rec.onresult = (e: any) => {
      let it = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) finalRef.current += r[0].transcript
        else it += r[0].transcript
      }
      setInterim(it)
    }
    rec.onerror = (e: any) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        setError('mic-denied'); activeRef.current = false; setRecording(false)
      }
    }
    rec.onend = () => {
      if (activeRef.current) { try { rec.start() } catch { /* ignore */ } }
      else setRecording(false)
    }
    recRef.current = rec
    activeRef.current = true
    try { rec.start(); setRecording(true) } catch { /* ignore */ }
  }

  function stop(): string {
    activeRef.current = false
    try { recRef.current?.stop() } catch { /* ignore */ }
    recRef.current = null
    setRecording(false)
    setInterim('')
    return finalRef.current.trim()
  }

  useEffect(() => () => { activeRef.current = false; try { recRef.current?.stop() } catch { /* ignore */ } }, [])
  return { supported, recording, interim, error, start, stop }
}

// ── 共用拖曳 hook ───────────────────────────────────────────────────────────
function useDraggable(initial: React.CSSProperties) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const dragRef = useRef<{ dx: number; dy: number } | null>(null)
  function onPointerDown(e: React.PointerEvent) {
    const host = (e.currentTarget.closest('[data-draggable]') as HTMLElement).getBoundingClientRect()
    dragRef.current = { dx: e.clientX - host.left, dy: e.clientY - host.top }
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!dragRef.current) return
    setPos({ x: e.clientX - dragRef.current.dx, y: e.clientY - dragRef.current.dy })
  }
  function onPointerUp() { dragRef.current = null }
  const style: React.CSSProperties = pos ? { left: pos.x, top: pos.y, right: 'auto', bottom: 'auto' } : initial
  return { style, handlers: { onPointerDown, onPointerMove, onPointerUp } }
}

// 關鍵字擷取(zh 啟發式;en 逐字稿不擷取,顯示完整即可)。
const PAIN_WORDS = ['難', '找不到', '不知道', '看不到', '搞不懂', '困惑', '問題', '怪', '卡住', '卡', '慢', '複雜', '錯', '不會', '奇怪', '不清楚', '麻煩', '為什麼', '怎麼']
const GOOD_WORDS = ['快', '清楚', '容易', '直覺', '方便', '好找', '喜歡', '順', '簡單', '明顯', '不錯']
function digestTranscript(transcript: string): string[] {
  const sents = transcript.split(/[。!?！？\n,，]/).map((s) => s.trim()).filter((s) => s.length >= 2)
  const picked = sents.filter((s) => PAIN_WORDS.some((k) => s.includes(k)) || GOOD_WORDS.some((k) => s.includes(k)))
  return Array.from(new Set(picked)).slice(0, 6)
}

// ── 進行中左上角小狀態列 ────────────────────────────────────────────────────
function FloatingStatus({ variant }: { variant: string }) {
  const t = tr(useLang())
  const { style, handlers } = useDraggable({ left: 12, top: 12 })
  return (
    <div
      data-draggable
      className="fixed flex cursor-grab select-none items-center gap-1.5 rounded-full border border-neutral-5 bg-surface px-2 py-1 active:cursor-grabbing"
      style={{ zIndex: Z.panel, maxWidth: 260, boxShadow: SHADOW, ...style }}
      {...handlers}
    >
      <GripVertical size={11} className="text-neutral-5" />
      <span style={{ fontSize: 11, fontWeight: 600 }} className="text-neutral-8">{t.version} {variant}</span>
    </div>
  )
}

// ── 可拖曳、可收合的懸浮面板(個人版任務指示 / 團體版主持面板共用)──────────────
// 拖曳新手引導:每次進入測試都顯示(同一瀏覽器可能輪流給不同人用),拖過或按「知道了」後
// 於本次測試期間隱藏。
function FloatingPanel({
  title, count, width, dragHint, showHint, onDismissHint, children,
}: {
  title: string
  count: string
  width: number
  dragHint: string
  showHint: boolean
  onDismissHint: () => void
  children: ReactNode
}) {
  const t = tr(useLang())
  const [collapsed, setCollapsed] = useState(false)
  const { style, handlers } = useDraggable({ right: 24, bottom: 24 })
  // 內容比視窗高時在面板內捲動;拖到下方後可用高度變少,但至少留 320px 可操作。
  const maxHeight = typeof style.top === 'number' ? `max(320px, calc(100vh - ${style.top + 16}px))` : 'calc(100vh - 48px)'

  return (
    <div
      data-draggable
      className="fixed flex flex-col rounded-xl border border-neutral-5 bg-surface"
      style={{ zIndex: Z.panel, width: `min(${width}px, calc(100vw - 32px))`, maxHeight, boxShadow: SHADOW, ...style }}
    >
      <div
        className="relative flex shrink-0 cursor-grab items-center gap-2 border-b border-neutral-4 px-3 py-2 active:cursor-grabbing"
        {...handlers}
        onPointerDown={(e) => { onDismissHint(); handlers.onPointerDown(e) }}
      >
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-md ${showHint ? 'animate-pulse' : ''}`}
          style={showHint ? { backgroundColor: 'var(--primary)', color: '#fff' } : undefined}
          aria-label={dragHint}
        >
          <Move size={15} className={showHint ? '' : 'text-neutral-6'} />
        </span>
        <ClipboardList size={16} className="text-primary" />
        <span style={{ fontSize: 13, fontWeight: 600 }} className="text-neutral-9">{title}</span>
        <Chip className="ml-auto">{count}</Chip>
        <Button
          variant="text" size="sm" iconOnly
          startIcon={collapsed ? ChevronUp : ChevronDown}
          aria-label={collapsed ? t.expand : t.collapse}
          onClick={() => setCollapsed((v) => !v)}
          style={{ height: 24, width: 24, minWidth: 0, padding: 0 }}
        />
      </div>

      {showHint && (
        <div
          className="absolute rounded-lg p-3"
          style={{ zIndex: Z.coach, left: 8, top: 46, width: 248, backgroundColor: 'var(--color-neutral-9-opaque, var(--color-neutral-9))', boxShadow: SHADOW }}
        >
          <p style={{ fontSize: 12, lineHeight: '155%', color: '#fff' }}>{dragHint}</p>
          <button
            type="button"
            onClick={onDismissHint}
            className="mt-2 rounded-md px-2.5 py-1"
            style={{ fontSize: 12, fontWeight: 600, backgroundColor: '#fff', color: 'var(--color-neutral-9)' }}
          >
            {t.dragHintGot}
          </button>
        </div>
      )}

      {!collapsed && children}
    </div>
  )
}

// ── 個人版:懸浮任務指示視窗 ──────────────────────────────────────────────────
function TaskPanel({
  tasks, index, onComplete,
}: {
  tasks: UTask<any>[]
  index: number
  onComplete: () => void
}) {
  const lang = useLang()
  const t = tr(lang)
  const [showHint, setShowHint] = useState(true)
  const total = tasks.length
  const current = tasks[index]
  const isLast = index >= total - 1

  return (
    <FloatingPanel
      title={t.taskTitle} count={`${Math.min(index + 1, total)} / ${total}`} width={320}
      dragHint={t.dragHint} showHint={showHint} onDismissHint={() => setShowHint(false)}
    >
      {current && (
        <div className="overflow-y-auto px-3 py-3">
          <ProgressBar value={total ? (index / total) * 100 : 0} height={6} />
          <p className="mt-2" style={{ fontSize: 14, fontWeight: 500, lineHeight: '150%' }}>{L(current.title, lang)}</p>
          {current.hint && (
            <p className="mt-1 text-neutral-7" style={{ fontSize: 12, lineHeight: '140%' }}>{L(current.hint, lang)}</p>
          )}
          <p className="mt-2 text-neutral-6" style={{ fontSize: 11, lineHeight: '140%' }}>{t.taskHintDefault}</p>
          <Button variant="primary" size="sm" startIcon={Check} className="mt-3 w-full" onClick={onComplete}>
            {isLast ? t.finishSee : t.doneNext}
          </Button>
        </div>
      )}
    </FloatingPanel>
  )
}

// ── 問卷:單題渲染器 ────────────────────────────────────────────────────────
function QuestionRenderer({
  q, value, onChange,
}: {
  q: SurveyQuestion
  value: number | string | undefined
  onChange: (v: number | string) => void
}) {
  const lang = useLang()
  const t = tr(lang)
  if (q.questionType === 'singleEase') {
    const pts = q.scalePoints ?? 7
    const minA = q.anchors ? L(q.anchors.min, lang) : t.anchorMin
    const maxA = q.anchors ? L(q.anchors.max, lang) : t.anchorMax
    return (
      <div>
        <p className="text-neutral-9" style={{ fontSize: 14, fontWeight: 500, lineHeight: '150%' }}>{L(q.prompt, lang)}</p>
        <div className="mt-3 flex gap-1.5">
          {Array.from({ length: pts }, (_, i) => i + 1).map((n) => {
            const selected = value === n
            return (
              <button
                key={n}
                type="button"
                onClick={() => onChange(n)}
                className="flex h-9 flex-1 items-center justify-center rounded-lg border"
                style={{
                  borderColor: selected ? 'var(--primary)' : 'var(--color-neutral-5)',
                  backgroundColor: selected ? 'var(--primary)' : 'var(--surface)',
                  color: selected ? 'var(--on-emphasis, #fff)' : 'var(--color-neutral-8)',
                  fontSize: 13, fontWeight: 600,
                }}
              >
                {n}
              </button>
            )
          })}
        </div>
        <div className="mt-1 flex justify-between text-neutral-6" style={{ fontSize: 11 }}>
          <span>{minA}</span>
          <span>{maxA}</span>
        </div>
      </div>
    )
  }
  const text = typeof value === 'string' ? value : ''
  const min = q.minChars ?? 0
  const len = text.trim().length
  return (
    <div>
      <p className="text-neutral-9" style={{ fontSize: 14, fontWeight: 500, lineHeight: '150%' }}>{L(q.prompt, lang)}</p>
      <Textarea
        className="mt-2"
        rows={3}
        placeholder={q.placeholder ? L(q.placeholder, lang) : t.writePlaceholder}
        value={text}
        onChange={(e) => onChange(e.target.value)}
      />
      {min > 0 && (
        <p className="mt-1 text-neutral-6" style={{ fontSize: 11 }}>
          {len >= min ? t.charOk(len) : t.charNeed(min, min - len)}
        </p>
      )}
    </div>
  )
}

// ── 問卷:一個作答步驟 ──────────────────────────────────────────────────────
function isAnswerValid(q: SurveyQuestion, value: number | string | undefined): boolean {
  const required = q.required ?? true
  if (q.questionType === 'singleEase') return !required || typeof value === 'number'
  const text = (typeof value === 'string' ? value : '').trim()
  if (!required && text.length === 0) return true
  if (text.length === 0) return false
  return text.length >= (q.minChars ?? 0)
}

/** 問卷填寫中的內容(key = 題目 id)。 */
type SurveyDraft = Record<string, number | string>

function SurveyStep({
  badge, title, questions, submitLabel, presentation = 'screen', initialDraft, onSubmit, onBack, backLabel,
}: {
  badge: string
  title: string
  questions: SurveyQuestion[]
  submitLabel?: string
  presentation?: 'screen' | 'overlay'
  /** 先前填到一半的內容。 */
  initialDraft?: SurveyDraft
  onSubmit: (answers: SurveyAnswer[]) => void
  /** 離開但不送出;帶出目前內容,讓呼叫端保留。 */
  onBack?: (draft: SurveyDraft) => void
  backLabel?: string
}) {
  const lang = useLang()
  const t = tr(lang)
  const [values, setValues] = useState<SurveyDraft>(initialDraft ?? {})
  const valid = questions.every((q) => isAnswerValid(q, values[q.id]))

  function submit() {
    const answers: SurveyAnswer[] = questions.map((q) => ({
      questionId: q.id,
      questionType: q.questionType,
      prompt: L(q.prompt, lang),
      value: values[q.id] ?? (q.questionType === 'singleEase' ? 0 : ''),
      ...(q.questionType === 'singleEase' ? { scaleMax: q.scalePoints ?? 7 } : {}),
    }))
    onSubmit(answers)
  }

  const card = (
    <div className="w-full rounded-xl border border-neutral-5 bg-surface p-8" style={{ maxWidth: 560, boxShadow: SHADOW }}>
      <Chip tone="info" className="mb-3">{badge}</Chip>
      <h2 className="text-neutral-9" style={{ fontSize: 18, fontWeight: 600, lineHeight: '130%' }}>{title}</h2>
      <div className="space-y-6" style={{ marginTop: 20 }}>
        {questions.map((q) => (
          <QuestionRenderer key={q.id} q={q} value={values[q.id]} onChange={(v) => setValues((prev) => ({ ...prev, [q.id]: v }))} />
        ))}
      </div>
      <Button variant="primary" className="mt-6 w-full" disabled={!valid} onClick={submit}>{submitLabel ?? t.submit}</Button>
      {onBack && (
        <Button variant="ghost" className="mt-2 w-full" onClick={() => onBack(values)}>{backLabel ?? t.backToTask}</Button>
      )}
    </div>
  )

  if (presentation === 'overlay') {
    return (
      <div className="fixed inset-0 overflow-y-auto" style={{ zIndex: Z.overlay, backgroundColor: 'rgba(0,0,0,0.32)' }}>
        <div className="flex w-full items-center justify-center p-6" style={{ minHeight: '100%' }}>{card}</div>
      </div>
    )
  }
  return <CenterScroll>{card}</CenterScroll>
}

// ── 問卷:結果頁的作答清單 ──────────────────────────────────────────────────
function SurveyAnswerList({ answers }: { answers: SurveyAnswer[] }) {
  const t = tr(useLang())
  return (
    <ul className="mt-2 space-y-2">
      {answers.map((a) => (
        <li key={a.questionId}>
          <p className="text-neutral-6" style={{ fontSize: 12 }}>{a.prompt}</p>
          <p className="text-neutral-9" style={{ fontSize: 13, fontWeight: 500, lineHeight: '150%' }}>
            {a.questionType === 'singleEase' ? t.pts(Number(a.value)) : (String(a.value).trim() || t.blank)}
          </p>
        </li>
      ))}
    </ul>
  )
}

// ── 單一版本的任務執行階段 ───────────────────────────────────────────────────
function RunPhase<A>({ project, variant, onDone }: { project: UTProject<A>; variant: string; onDone: (run: VariantRun) => void }) {
  const lang = useLang()
  const t = tr(lang)
  const v = project.variants[variant]
  const actionsRef = useRef<A[]>([])
  const taskStartRef = useRef(0)
  const prevTaskStartRef = useRef(0)
  const outcomesRef = useRef<TaskOutcome[]>([])
  const surveysRef = useRef<{ taskId: string; taskTitle: string; answers: SurveyAnswer[] }[]>([])
  const startedRef = useRef<Date>(new Date())
  const [index, setIndex] = useState(0)
  const [surveyIdx, setSurveyIdx] = useState<number | null>(null)
  const [draft, setDraft] = useState<SurveyDraft>({}) // 目前這個任務填到一半的問卷
  const rec = useThinkAloud(lang)

  useEffect(() => { rec.start() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function finishVariant() {
    const outcomes = outcomesRef.current
    const successCount = outcomes.filter((o) => o.result === 'success').length
    const total = outcomes.length
    const transcript = rec.stop()
    onDone({
      variant,
      variantLabel: L(v.label, lang),
      outcomes,
      successCount,
      total,
      rate: total ? Math.round((successCount / total) * 100) : 0,
      startedAt: startedRef.current,
      finishedAt: new Date(),
      transcript,
      taskSurveys: surveysRef.current,
    })
  }

  function advanceOrFinish() {
    if (index >= project.tasks.length - 1) finishVariant()
    else setIndex(index + 1)
  }

  function complete() {
    const task = project.tasks[index]
    const sliceStart = taskStartRef.current
    const slice = actionsRef.current.slice(sliceStart)
    const { ok, reason } = task.check(slice)
    outcomesRef.current.push({
      id: task.id,
      title: L(task.title, lang),
      result: ok ? 'success' : 'fail',
      reason: ok ? undefined : (L(reason, lang) || (lang === 'en' ? 'Did not complete the required action' : '未實際完成任務指定的操作')),
    })
    prevTaskStartRef.current = sliceStart
    taskStartRef.current = actionsRef.current.length

    if (postTaskQuestionsFor(project, task).length > 0) {
      setSurveyIdx(index)
      return
    }
    advanceOrFinish()
  }

  // 誤觸「完成」時:撤銷剛記下的這筆任務結果,還原操作起點,回到任務繼續做;已填的問卷內容保留。
  function backToTask(filled: SurveyDraft) {
    setDraft(filled)
    outcomesRef.current.pop()
    taskStartRef.current = prevTaskStartRef.current
    setSurveyIdx(null)
  }

  function onSurveySubmit(answers: SurveyAnswer[]) {
    const task = project.tasks[index]
    surveysRef.current.push({ taskId: task.id, taskTitle: L(task.title, lang), answers })
    setSurveyIdx(null)
    setDraft({})
    advanceOrFinish()
  }

  const surveyTask = surveyIdx !== null ? project.tasks[surveyIdx] : null

  return (
    <div className="relative h-screen w-full">
      {v.render({ onAction: (a) => { actionsRef.current.push(a) } })}
      <FloatingStatus variant={variant} />
      <TaskPanel tasks={project.tasks} index={index} onComplete={complete} />
      {surveyTask && (
        <SurveyStep
          key={surveyTask.id}
          badge={t.postTaskBadge(surveyIdx! + 1)}
          title={t.postTaskTitle}
          questions={postTaskQuestionsFor(project, surveyTask)}
          submitLabel={t.postTaskSubmit}
          presentation="overlay"
          initialDraft={draft}
          onSubmit={onSurveySubmit}
          onBack={backToTask}
          backLabel={t.backToTask}
        />
      )}
    </div>
  )
}

// 置中但可捲動的全螢幕容器:內容比視窗高時,頂部仍可捲到(避免 flex 置中把頂端裁掉)。
function CenterScroll({ children }: { children: ReactNode }) {
  return (
    <div className="h-screen w-full overflow-y-auto bg-canvas">
      <div className="flex w-full items-center justify-center p-6" style={{ minHeight: '100%' }}>{children}</div>
    </div>
  )
}

// ── 兩個版本之間的過場頁 ────────────────────────────────────────────────────
function Interstitial({ badge, next, body, onNext, onBack }: { badge: string; next: string; body: string; onNext: () => void; onBack?: () => void }) {
  const t = tr(useLang())
  return (
    <CenterScroll>
      <div className="w-full rounded-xl border border-neutral-5 bg-surface p-8 text-center" style={{ maxWidth: 480, boxShadow: SHADOW }}>
        <Chip tone="success" className="mb-3">{badge}</Chip>
        <h2 className="text-neutral-9" style={{ fontSize: 18, fontWeight: 600 }}>{t.nextUp(next)}</h2>
        <p className="mt-2 text-neutral-7" style={{ fontSize: 13, lineHeight: '150%' }}>{body}</p>
        <Button variant="primary" className="w-full" style={{ marginTop: 20 }} startIcon={ArrowRight} onClick={onNext}>
          {t.startVariant(next)}
        </Button>
        {onBack && <Button variant="text" className="mt-2 w-full" onClick={onBack}>{t.grpBack}</Button>}
      </div>
    </CenterScroll>
  )
}

// ── 密碼閘門 ────────────────────────────────────────────────────────────────
function PasswordGate({ password, lang, onUnlock }: { password: string; lang: Lang; onUnlock: () => void }) {
  const t = tr(lang)
  const [val, setVal] = useState('')
  const [err, setErr] = useState(false)
  function submit() {
    if (val === password) onUnlock()
    else setErr(true)
  }
  return (
    <CenterScroll>
      <div className="w-full rounded-xl border border-neutral-5 bg-surface p-8 text-center" style={{ maxWidth: 400, boxShadow: SHADOW }}>
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: 'var(--info-subtle)' }}>
          <Lock size={22} style={{ color: 'var(--info-text)' }} />
        </div>
        <h1 className="text-neutral-9" style={{ fontSize: 18, fontWeight: 600 }}>{t.pwTitle}</h1>
        <p className="mt-1 text-neutral-7" style={{ fontSize: 13 }}>{t.pwDesc}</p>
        <Input
          className="mt-4"
          type="password"
          placeholder={t.pwPlaceholder}
          value={val}
          autoFocus
          onChange={(e) => { setVal(e.target.value); setErr(false) }}
          onKeyDown={(e) => { if (e.key === 'Enter') submit() }}
        />
        {err && <p className="mt-2" style={{ fontSize: 12, color: 'var(--error-text)' }}>{t.pwError}</p>}
        <Button variant="primary" className="mt-4 w-full" disabled={!val} onClick={submit}>{t.pwEnter}</Button>
      </div>
    </CenterScroll>
  )
}

// ── 語言切換段控 ────────────────────────────────────────────────────────────
function LangToggle({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  const opts: Lang[] = ['zh', 'en']
  return (
    <div className="flex items-center gap-1 rounded-lg border border-neutral-5" style={{ padding: 2 }}>
      <Languages size={14} className="ml-1 text-neutral-6" />
      {opts.map((o) => {
        const active = lang === o
        return (
          <button
            key={o}
            type="button"
            onClick={() => onChange(o)}
            className="rounded-[6px] px-2 py-1"
            style={{
              fontSize: 12, fontWeight: 600,
              backgroundColor: active ? 'var(--primary)' : 'transparent',
              color: active ? 'var(--on-emphasis, #fff)' : 'var(--color-neutral-7)',
            }}
          >
            {CHROME[o].langName}
          </button>
        )
      })}
    </div>
  )
}

// ── 封面(兩種情境共用外殼;children = 各自的說明列、欄位與開始按鈕)──────────────
function IntroRow({ icon: Icon, title, children }: { icon: LucideIcon; title?: string; children: ReactNode }) {
  return (
    <div className="mt-4 flex items-start gap-2">
      <Icon size={18} className="mt-0.5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1 text-neutral-8" style={{ fontSize: 13, lineHeight: '150%' }}>
        {title && <p style={{ fontWeight: 600 }} className="text-neutral-9">{title}</p>}
        {children}
      </div>
    </div>
  )
}
function IntroShell({
  title, goal, badge, estTime, rulesTitle, rules, lang, onLangChange, children,
}: {
  title: Localized
  goal: Localized
  badge: string
  estTime: string
  rulesTitle: string
  rules: string[]
  lang: Lang
  onLangChange: (l: Lang) => void
  children: ReactNode
}) {
  const t = tr(lang)
  return (
    <CenterScroll>
      <div className="w-full rounded-xl border border-neutral-5 bg-surface p-8" style={{ maxWidth: 560, boxShadow: SHADOW }}>
        <div className="mb-3 flex items-center justify-between">
          <Chip tone="info">{badge}</Chip>
          <LangToggle lang={lang} onChange={onLangChange} />
        </div>
        <h1 className="text-neutral-9" style={{ fontSize: 22, fontWeight: 600, lineHeight: '130%' }}>{L(title, lang)}</h1>

        <div className="mt-2 flex items-center gap-1.5 text-neutral-7" style={{ fontSize: 13 }}>
          <Clock size={15} className="shrink-0" />
          <span>{estTime}</span>
        </div>

        <IntroRow icon={Target} title={t.goal}><p className="mt-0.5">{L(goal, lang)}</p></IntroRow>
        <IntroRow icon={Info} title={rulesTitle}>
          <ul className="mt-1 list-disc space-y-1 pl-4">{rules.map((s, i) => <li key={i}>{s}</li>)}</ul>
        </IntroRow>
        {children}
      </div>
    </CenterScroll>
  )
}

// ── 個人版封面 ──────────────────────────────────────────────────────────────
function IntroScreen({
  project, badge, note, record, estimatedMinutes, tester, email, lang, onLangChange, onTesterChange, onEmailChange, onStart,
}: {
  project: UTProject<any>
  badge: string
  note: ReactNode
  record: boolean
  estimatedMinutes: number
  tester: string
  email: string
  lang: Lang
  onLangChange: (l: Lang) => void
  onTesterChange: (s: string) => void
  onEmailChange: (s: string) => void
  onStart: () => void
}) {
  const t = tr(lang)
  const canStart = tester.trim().length > 0 && email.trim().length > 0
  return (
    <IntroShell
      title={project.title} goal={project.goal} badge={badge} estTime={t.estTime(estimatedMinutes)}
      rulesTitle={t.instructions} rules={project.instructions.map((s) => L(s, lang))} lang={lang} onLangChange={onLangChange}
    >
      <IntroRow icon={ClipboardList}><p>{note}</p></IntroRow>
      <IntroRow icon={Mic}>
        <p>
          {t.micNote}
          {record && <><br />{t.recNote}</>}
          <br />
          <span style={{ color: 'var(--warning-text)', fontWeight: 600 }}>{t.envCaveat}</span>
        </p>
      </IntroRow>

      <label className="mt-6 block" style={{ marginBottom: 6, fontSize: 13, fontWeight: 600 }}>{t.nameLabel}</label>
      <Input
        placeholder={t.namePlaceholder} value={tester}
        onChange={(e) => onTesterChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && canStart) onStart() }}
      />

      <label className="mt-4 block" style={{ marginBottom: 6, fontSize: 13, fontWeight: 600 }}>{t.emailLabel}</label>
      <Input
        type="email" placeholder={t.emailPlaceholder} value={email}
        onChange={(e) => onEmailChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && canStart) onStart() }}
      />

      <Button variant="primary" className="mt-4 w-full" disabled={!canStart} onClick={onStart}>
        {t.startBtn}
      </Button>
    </IntroShell>
  )
}

// ── 共用:逐項任務結果清單 ───────────────────────────────────────────────────
function OutcomeList({ outcomes }: { outcomes: TaskOutcome[] }) {
  const t = tr(useLang())
  return (
    <ul className="mt-2 space-y-2">
      {outcomes.map((o, i) => (
        <li key={o.id} className="flex items-start gap-2" style={{ fontSize: 13 }}>
          {o.result === 'success'
            ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--success-text)' }} />
            : <XCircle size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--error-text)' }} />}
          <div>
            <span className="text-neutral-8">{i + 1}. {o.title} </span>
            <Chip tone={o.result === 'success' ? 'success' : 'error'}>{o.result === 'success' ? t.success : t.fail}</Chip>
            {o.result === 'fail' && o.reason && (
              <p className="mt-0.5 text-neutral-6" style={{ fontSize: 12 }}>{t.failReason}:{o.reason}</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}

// ── 「做失敗卻自評偏容易」分析(false-easy)──────────────────────────────────
const FALSE_EASY_RATIO = 0.7 // 自評分數 / 量表上限 ≥ 0.7 視為偏「容易」
type FalseEasyItem = { taskTitle: string; score: number; scaleMax: number }
function falseEasyItems(run: VariantRun): FalseEasyItem[] {
  const out: FalseEasyItem[] = []
  for (const o of run.outcomes) {
    if (o.result !== 'fail') continue
    const ts = run.taskSurveys.find((s) => s.taskId === o.id)
    const seq = ts?.answers.find((a) => a.questionType === 'singleEase')
    if (!seq || typeof seq.value !== 'number') continue
    const max = seq.scaleMax ?? 7
    if (max > 0 && seq.value / max >= FALSE_EASY_RATIO) out.push({ taskTitle: o.title, score: seq.value, scaleMax: max })
  }
  return out
}
function FalseEasySection({ runs }: { runs: VariantRun[] }) {
  const t = tr(useLang())
  const blocks = runs
    .map((r) => ({ variant: r.variant, items: falseEasyItems(r) }))
    .filter((b) => b.items.length > 0)
  if (!blocks.length) return null
  return (
    <div className="rounded-lg border p-4" style={{ marginTop: 20, borderColor: 'var(--warning-text)', backgroundColor: 'var(--warning-subtle)' }}>
      <div className="flex items-start gap-2">
        <AlertTriangle size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--warning-text)' }} />
        <div>
          <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--warning-text)' }}>{t.falseEasyHeading}</p>
          <p className="mt-1" style={{ fontSize: 12, lineHeight: '150%', color: 'var(--warning-text)' }}>{t.falseEasyDesc}</p>
          {blocks.map((b) => (
            <div key={b.variant} className="mt-2">
              {runs.length > 1 && <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--warning-text)' }}>{t.version} {b.variant}</p>}
              <ul className="list-disc pl-4" style={{ fontSize: 12, lineHeight: '160%', color: 'var(--warning-text)' }}>
                {b.items.map((it, i) => <li key={i}>{t.falseEasyItem(it.taskTitle, it.score, it.scaleMax)}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
// false-easy 匯出列(Excel / 文字共用)。
function falseEasyExportLines(runs: VariantRun[], t: Chrome): string[] {
  const lines: string[] = []
  for (const r of runs) {
    for (const it of falseEasyItems(r)) {
      lines.push(`${runs.length > 1 ? `[${t.version} ${r.variant}] ` : ''}${t.falseEasyItem(it.taskTitle, it.score, it.scaleMax)}`)
    }
  }
  return lines
}

// ── 放聲思考逐字稿 + 自動重點 ────────────────────────────────────────────────
function TranscriptBlock({ title, transcript }: { title: string; transcript: string }) {
  const t = tr(useLang())
  const [open, setOpen] = useState(false)
  const digest = digestTranscript(transcript)
  return (
    <div className="mt-4">
      <p className="text-neutral-9" style={{ fontSize: 13, fontWeight: 600 }}>{title}</p>
      {transcript ? (
        <>
          <p className="mt-1 text-neutral-7" style={{ fontSize: 12 }}>{t.digestLabel}</p>
          {digest.length ? (
            <ul className="mt-1 list-disc space-y-1 pl-4 text-neutral-8" style={{ fontSize: 12, lineHeight: '150%' }}>
              {digest.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          ) : (
            <p className="mt-1 text-neutral-6" style={{ fontSize: 12 }}>{t.digestNone}</p>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="text-primary"
            style={{ marginTop: 6, fontSize: 12, fontWeight: 500 }}
          >
            {open ? t.transcriptCollapse : t.transcriptExpand(transcript.length)}
          </button>
          {open && (
            <p className="mt-1 whitespace-pre-wrap rounded-lg border border-neutral-4 bg-canvas p-3 text-neutral-8" style={{ fontSize: 12, lineHeight: '160%' }}>
              {transcript}
            </p>
          )}
        </>
      ) : (
        <p className="mt-1 text-neutral-6" style={{ fontSize: 12 }}>{t.transcriptNone}</p>
      )}
    </div>
  )
}

// ── 結果頁底部的匯出按鈕 ────────────────────────────────────────────────────
// 結果頁底部「固定」動作列:交回提醒 + 匯出 Excel / 複製文字 / 重新測試,永遠可見。
function ResultActionBar({ onExcel, onCopyText, onReset, title, desc }: { onExcel: () => void; onCopyText: () => void; onReset: () => void; title?: string; desc?: string }) {
  const t = tr(useLang())
  const [copied, setCopied] = useState(false)
  return (
    <div className="fixed inset-x-0 bottom-0 border-t border-neutral-5 bg-surface" style={{ zIndex: Z.bar, boxShadow: '0 -2px 10px rgba(0,0,0,0.06)' }}>
      <div className="mx-auto flex w-full flex-wrap items-center gap-3 px-5 py-3" style={{ maxWidth: 680 }}>
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <Info size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--warning-text)' }} />
          <div className="min-w-0" style={{ fontSize: 12, lineHeight: '140%' }}>
            <p style={{ fontWeight: 700 }} className="text-neutral-9">{title ?? t.noticeSingleTitle}</p>
            <p className="text-neutral-7">{desc ?? t.noticeSingleDesc}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button variant="primary" size="sm" startIcon={FileSpreadsheet} onClick={onExcel}>{t.exportExcel}</Button>
          <Button
            variant="secondary" size="sm"
            startIcon={copied ? Check : ClipboardCopy}
            onClick={async () => { onCopyText(); setCopied(true); setTimeout(() => setCopied(false), 1500) }}
          >
            {copied ? t.copied : t.copyText}
          </Button>
          <Button variant="text" size="sm" startIcon={RotateCcw} onClick={onReset}>{t.restart}</Button>
        </div>
      </div>
    </div>
  )
}

function ResultShell({ badge, children }: { badge: string; children: ReactNode }) {
  return (
    <CenterScroll>
      <div className="w-full rounded-xl border border-neutral-5 bg-surface p-8" style={{ maxWidth: 640, paddingBottom: 128, boxShadow: SHADOW }}>
        <Chip tone="info" className="mb-3">{badge}</Chip>
        {children}
      </div>
    </CenterScroll>
  )
}

// ── 問卷:匯出文字列 + 結果頁區塊 ─────────────────────────────────────────────
function fmtAnswer(a: SurveyAnswer, t: Chrome): string {
  return a.questionType === 'singleEase' ? t.pts(Number(a.value)) : (String(a.value).trim() || t.blank)
}
function surveyTextLines(label: string, taskSurveys: VariantRun['taskSurveys'], postTestAnswers: SurveyAnswer[], t: Chrome): string[] {
  const out: string[] = []
  if (taskSurveys.length) {
    for (const ts of taskSurveys) {
      out.push(`  ${t.surveyTaskLabel(ts.taskTitle)}`)
      for (const a of ts.answers) out.push(`    - ${a.prompt} → ${fmtAnswer(a, t)}`)
    }
  }
  if (postTestAnswers.length) {
    out.push(`  ${label}${t.surveyPostTest}:`)
    for (const a of postTestAnswers) out.push(`    - ${a.prompt} → ${fmtAnswer(a, t)}`)
  }
  return out
}
function surveyExcelRows(taskSurveys: VariantRun['taskSurveys'], postTestAnswers: SurveyAnswer[], t: Chrome): (string | number)[][] {
  const rows: (string | number)[][] = []
  for (const ts of taskSurveys) {
    for (const a of ts.answers) rows.push([t.xSurveyTask(ts.taskTitle), a.prompt, fmtAnswer(a, t)])
  }
  for (const a of postTestAnswers) rows.push([t.xSurveyPost, a.prompt, fmtAnswer(a, t)])
  return rows
}
function SurveySection({ heading, taskSurveys, postTestAnswers }: { heading: string; taskSurveys: VariantRun['taskSurveys']; postTestAnswers?: SurveyAnswer[] }) {
  const t = tr(useLang())
  const post = postTestAnswers ?? []
  if (!taskSurveys.length && !post.length) return null
  return (
    <div style={{ marginTop: 20 }}>
      <p className="text-neutral-9" style={{ fontSize: 13, fontWeight: 600 }}>{heading}</p>
      {taskSurveys.map((ts) => (
        <div key={ts.taskId} className="mt-3">
          <p className="text-neutral-7" style={{ fontSize: 12, fontWeight: 600 }}>{t.surveyTaskLabel(ts.taskTitle)}</p>
          <SurveyAnswerList answers={ts.answers} />
        </div>
      ))}
      {post.length > 0 && (
        <div className="mt-3">
          <p className="text-neutral-7" style={{ fontSize: 12, fontWeight: 600 }}>{t.surveyPostTest}</p>
          <SurveyAnswerList answers={post} />
        </div>
      )}
    </div>
  )
}

// ── 單版本結果頁 ─────────────────────────────────────────────────────────────
function SingleResultScreen({ project, run, tester, email, postTestAnswers, recording, recordingBlob, onReset }: { project: UTProject<any>; run: VariantRun; tester: string; email: string; postTestAnswers: SurveyAnswer[]; recording: boolean; recordingBlob: Blob | null; onReset: () => void }) {
  const lang = useLang()
  const t = tr(lang)
  const feLines = falseEasyExportLines([run], t)
  function excel() {
    const rows: (string | number)[][] = [
      [t.xName, L(project.title, lang)],
      [t.xTester, tester || '—'],
      [t.emailLabel, email || '—'],
      [t.xVersion, `${run.variant}(${run.variantLabel})`],
      [t.xDate, fmtDateTime(run.startedAt)],
      [t.xDurationMin, durationMin(run.startedAt, run.finishedAt)],
      [t.xRate, `${run.rate}% (${run.successCount}/${run.total})`],
      [],
      ['#', t.xTask, t.xResult, t.xReason],
      ...run.outcomes.map((o, i) => [i + 1, o.title, o.result === 'success' ? t.success : t.fail, o.reason ?? '']),
      ...(feLines.length ? [[], [t.falseEasyExcel, feLines.join(' / ')]] : []),
      [],
      [t.xDigest, digestTranscript(run.transcript).join(' / ') || t.none],
      [t.xTranscript, run.transcript || t.none],
      ...(run.taskSurveys.length || postTestAnswers.length ? [[], [t.xCategory, t.xQuestion, t.xAnswer], ...surveyExcelRows(run.taskSurveys, postTestAnswers, t)] : []),
    ]
    downloadExcel(`UT-${project.id}-${run.variant}-${tester || 'anon'}.xls`, rows)
  }
  function text() {
    const lines = [
      `${t.xName}:${L(project.title, lang)}`,
      `${t.xTester}:${tester || '—'}`,
      `${t.emailLabel}:${email || '—'}`,
      `${t.xVersion}:${run.variant}(${run.variantLabel})`,
      `${t.xDate}:${fmtDateTime(run.startedAt)}`,
      `${t.duration}:${t.durationVal(durationMin(run.startedAt, run.finishedAt))}`,
      `${t.xRate}:${run.rate}% (${run.successCount}/${run.total})`,
      '',
      `${t.xTaskResults}`,
      ...run.outcomes.map((o, i) => `  ${i + 1}. [${o.result === 'success' ? t.success : t.fail}] ${o.title}${o.result === 'fail' && o.reason ? ` — ${t.failReason}:${o.reason}` : ''}`),
      ...(feLines.length ? ['', `${t.falseEasyExcel}:`, ...feLines.map((l) => `  - ${l}`)] : []),
      '',
      `${t.xDigest}:${digestTranscript(run.transcript).join(' / ') || t.none}`,
      `${t.xTranscript}:${run.transcript || t.none}`,
      ...(run.taskSurveys.length || postTestAnswers.length ? ['', ...surveyTextLines('', run.taskSurveys, postTestAnswers, t)] : []),
    ]
    copyToClipboard(lines.join('\n'))
  }

  const toasts = useAutoDeliver({ excel, recordingBase: `UT-${project.id}-${run.variant}-${tester || 'anon'}`, recording, recordingBlob, lang })

  return (
    <>
    <ResultShell badge={t.resultBadgeSingle(run.variant)}>
      <h1 className="text-neutral-9" style={{ fontSize: 22, fontWeight: 600, lineHeight: '130%' }}>{L(project.title, lang)}</h1>

      <div className="rounded-lg border border-neutral-4 p-4" style={{ marginTop: 20 }}>
        <div className="flex items-baseline gap-2">
          <span style={{ fontSize: 36, fontWeight: 700 }} className="text-primary">{run.rate}%</span>
          <span className="text-neutral-7" style={{ fontSize: 13 }}>{t.successRate(run.successCount, run.total)}</span>
        </div>
        <ProgressBar className="mt-2" value={run.rate} height={8} />
      </div>

      <div className="mt-4 grid grid-cols-2 text-neutral-8" style={{ fontSize: 13, columnGap: 16, rowGap: 8 }}>
        <div><span className="text-neutral-6">{t.tester}:</span> <b>{tester || '—'}</b></div>
        <div><span className="text-neutral-6">{t.emailLabel}:</span> {email || '—'}</div>
        <div><span className="text-neutral-6">{t.version}:</span> {run.variant}({run.variantLabel})</div>
        <div><span className="text-neutral-6">{t.date}:</span> {fmtDateTime(run.startedAt)}</div>
        <div><span className="text-neutral-6">{t.duration}:</span> {t.durationVal(durationMin(run.startedAt, run.finishedAt))}</div>
      </div>

      <p className="text-neutral-9" style={{ marginTop: 20, fontSize: 13, fontWeight: 600 }}>{t.taskSummary}</p>
      <OutcomeList outcomes={run.outcomes} />

      <FalseEasySection runs={[run]} />

      <TranscriptBlock title={t.transcriptTitleSingle} transcript={run.transcript} />

      <SurveySection heading={t.surveyHeadingSingle} taskSurveys={run.taskSurveys} postTestAnswers={postTestAnswers} />
    </ResultShell>
    <ResultActionBar onExcel={excel} onCopyText={text} onReset={onReset} />
    <ToastHost toasts={toasts} />
    </>
  )
}

// ── 綜合結論(N 個版本)──────────────────────────────────────────────────────
function concludeMulti(runs: VariantRun[], t: Chrome) {
  const total = runs[0]?.total ?? 0
  const max = Math.max(...runs.map((r) => r.successCount))
  const best = runs.filter((r) => r.successCount === max)
  if (best.length === runs.length) return t.concludeSame(max, total)
  if (best.length > 1) return t.concludeTie(best.map((r) => `${t.version} ${r.variant}`).join('、'), max, total, best[0].rate)
  const b = best[0]
  const others = runs.filter((r) => r !== b)
  return t.concludeBest(b.variant, b.variantLabel, b.rate, b.successCount, b.total, others.map((r) => `${t.version} ${r.variant} ${r.rate}%`).join('、'))
}
function thinkAloudNote(runs: VariantRun[], t: Chrome) {
  if (runs.every((r) => !r.transcript)) return t.taNone
  return t.taPrefix + runs.map((r) => {
    const d = digestTranscript(r.transcript)
    return `${t.version} ${r.variant}:${d.length ? d.join(';') : t.taNoKey}`
  }).join(' / ') + '。'
}

function CombinedResultScreen({ project, runs, tester, email, postTestAnswers, recording, recordingBlob, onReset }: { project: UTProject<any>; runs: VariantRun[]; tester: string; email: string; postTestAnswers: SurveyAnswer[]; recording: boolean; recordingBlob: Blob | null; onReset: () => void }) {
  const lang = useLang()
  const t = tr(lang)
  const conclusion = concludeMulti(runs, t)
  const taNote = thinkAloudNote(runs, t)
  const variantsLabel = runs.map((r) => r.variant).join(' vs ')
  const hasSurvey = runs.some((r) => r.taskSurveys.length > 0) || postTestAnswers.length > 0
  const feLines = falseEasyExportLines(runs, t)

  function excel() {
    const taskRows = project.tasks.map((task, i) => {
      const cells: (string | number)[] = [i + 1, L(task.title, lang)]
      runs.forEach((r) => {
        const o = r.outcomes.find((x) => x.id === task.id)
        cells.push(o?.result === 'success' ? t.success : t.fail, o?.reason ?? '')
      })
      return cells
    })
    const header: string[] = ['#', t.xTask]
    runs.forEach((r) => header.push(`${r.variant} ${t.xResult}`, `${r.variant} ${t.xReason}`))
    const rows: (string | number)[][] = [
      [t.xName, L(project.title, lang)],
      [t.xTester, tester || '—'],
      [t.emailLabel, email || '—'],
      [t.xDate, fmtDateTime(runs[0].startedAt)],
      [],
      ...runs.map((r) => [`${t.version} ${r.variant} ${t.xRate}`, `${r.rate}% (${r.successCount}/${r.total})`]),
      [t.xConclusion, conclusion],
      [t.xTaNote, taNote],
      ...(feLines.length ? [[], [t.falseEasyExcel, feLines.join(' / ')]] : []),
      [],
      header,
      ...taskRows,
      [],
      ...runs.map((r) => [`${t.version} ${r.variant} ${t.xTranscript}`, r.transcript || t.none]),
      ...(hasSurvey
        ? [[], [t.xCategory, t.xQuestion, t.xAnswer],
            ...runs.flatMap((r) => surveyExcelRows(r.taskSurveys, [], t).map((row) => [`${r.variant} · ${row[0]}`, row[1], row[2]])),
            ...surveyExcelRows([], postTestAnswers, t)]
        : []),
    ]
    downloadExcel(`UT-${project.id}-${runs.map((r) => r.variant).join('')}-${tester || 'anon'}.xls`, rows)
  }
  function text() {
    const lines = [
      `${t.xName}:${L(project.title, lang)}`,
      `${t.xTester}:${tester || '—'}`,
      `${t.emailLabel}:${email || '—'}`,
      `${t.xDate}:${fmtDateTime(runs[0].startedAt)}`,
      '',
      ...runs.map((r) => t.xRateOf(r.variant, r.variantLabel, r.rate, r.successCount, r.total)),
      '',
      `${t.xPerCompare}`,
      ...project.tasks.map((task, i) => {
        const per = runs.map((r) => {
          const o = r.outcomes.find((x) => x.id === task.id)
          return `     ${r.variant}:${o?.result === 'success' ? t.success : `${t.fail}(${o?.reason ?? ''})`}`
        }).join('\n')
        return `  ${i + 1}. ${L(task.title, lang)}\n${per}`
      }),
      ...(feLines.length ? ['', `${t.falseEasyExcel}:`, ...feLines.map((l) => `  - ${l}`)] : []),
      '',
      `${t.xConclusion}:${conclusion}`,
      `${taNote}`,
      '',
      ...runs.map((r) => `${t.version} ${r.variant} ${t.xTranscript}:${r.transcript || t.none}`),
      ...(hasSurvey
        ? ['',
            ...runs.flatMap((r) => surveyTextLines(`${t.version} ${r.variant} `, r.taskSurveys, [], t)),
            ...surveyTextLines('', [], postTestAnswers, t)]
        : []),
    ]
    copyToClipboard(lines.join('\n'))
  }

  const Stat = ({ run }: { run: VariantRun }) => (
    <div className="flex-1 rounded-lg border border-neutral-4 p-4" style={{ minWidth: 150 }}>
      <p style={{ fontSize: 13, fontWeight: 600 }} className="text-neutral-9">{t.version} {run.variant}</p>
      <p className="text-neutral-6" style={{ fontSize: 12 }}>{run.variantLabel}</p>
      <div className="mt-2 flex items-baseline gap-2">
        <span style={{ fontSize: 28, fontWeight: 700 }} className="text-primary">{run.rate}%</span>
        <span className="text-neutral-7" style={{ fontSize: 12 }}>{t.successOf(run.successCount, run.total)}</span>
      </div>
      <ProgressBar className="mt-2" value={run.rate} height={6} />
    </div>
  )

  const toasts = useAutoDeliver({ excel, recordingBase: `UT-${project.id}-${runs.map((r) => r.variant).join('')}-${tester || 'anon'}`, recording, recordingBlob, lang })

  return (
    <>
    <ResultShell badge={t.resultBadgeCombined(variantsLabel)}>
      <h1 className="text-neutral-9" style={{ fontSize: 22, fontWeight: 600, lineHeight: '130%' }}>{L(project.title, lang)}</h1>
      <div className="mt-2 text-neutral-8" style={{ fontSize: 13 }}>
        <span className="text-neutral-6">{t.tester}:</span> <b>{tester || '—'}</b>
        <span className="ml-4 text-neutral-6">{t.emailLabel}:</span> {email || '—'}
        <span className="ml-4 text-neutral-6">{t.date}:</span> {fmtDateTime(runs[0].startedAt)}
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        {runs.map((r) => <Stat key={r.variant} run={r} />)}
      </div>

      <div className="mt-4 rounded-lg p-4" style={{ backgroundColor: 'var(--info-subtle)' }}>
        <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--info-text)' }}>{t.xConclusion}</p>
        <p className="mt-1" style={{ fontSize: 13, lineHeight: '150%', color: 'var(--info-text)' }}>{conclusion}</p>
        <p className="mt-2" style={{ fontSize: 12, lineHeight: '150%', color: 'var(--info-text)' }}>{taNote}</p>
      </div>

      <FalseEasySection runs={runs} />

      {runs.map((r) => (
        <div key={r.variant}>
          <p className="text-neutral-9" style={{ marginTop: 20, fontSize: 13, fontWeight: 600 }}>{t.perVariant(r.variant)}</p>
          <OutcomeList outcomes={r.outcomes} />
          <TranscriptBlock title={t.transcriptTitle(r.variant)} transcript={r.transcript} />
          <SurveySection heading={t.surveyHeading(r.variant)} taskSurveys={r.taskSurveys} />
        </div>
      ))}

      <SurveySection heading={t.surveyPostTest} taskSurveys={[]} postTestAnswers={postTestAnswers} />
    </ResultShell>
    <ResultActionBar onExcel={excel} onCopyText={text} onReset={onReset} />
    <ToastHost toasts={toasts} />
    </>
  )
}

// ── 對外:單版本流程 ────────────────────────────────────────────────────────
export function UsabilityTest<A>({ project, variant, password, record = false, defaultLang = 'zh', estimatedMinutes = 15 }: { project: UTProject<A>; variant: string; password?: string; record?: boolean; defaultLang?: Lang; estimatedMinutes?: number; /** @deprecated 已停用,傳了也不會送出任何資料。 */ submit?: SubmitConfig }) {
  const [lang, setLang] = useState<Lang>(defaultLang)
  const [unlocked, setUnlocked] = useState(!password)
  const [phase, setPhase] = useState<'intro' | 'running' | 'posttest' | 'done'>('intro')
  const [tester, setTester] = useState('')
  const [email, setEmail] = useState('')
  const [run, setRun] = useState<VariantRun | null>(null)
  const [postTest, setPostTest] = useState<SurveyAnswer[]>([])
  const [recordingBlob, setRecordingBlob] = useState<Blob | null>(null)
  const postTestQs = project.postTestSurvey ?? []
  const rec = useScreenRecorder()
  const t = tr(lang)

  useEffect(() => { if (phase === 'done') rec.stop().then(setRecordingBlob) }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  let content: ReactNode
  if (!unlocked) {
    content = <PasswordGate password={password ?? ""} lang={lang} onUnlock={() => setUnlocked(true)} />
  } else if (phase === 'intro') {
    content = (
      <IntroScreen
        project={project}
        badge={t.badgeSingle(variant)}
        note={t.noteSingle(project.tasks.length)}
        record={record}
        estimatedMinutes={estimatedMinutes}
        tester={tester}
        email={email}
        lang={lang}
        onLangChange={setLang}
        onTesterChange={setTester}
        onEmailChange={setEmail}
        onStart={() => { if (tester.trim() && email.trim()) { if (record) rec.start(); setPhase('running') } }}
      />
    )
  } else if (phase === 'running') {
    content = <RunPhase project={project} variant={variant} onDone={(r) => { setRun(r); setPhase(postTestQs.length ? 'posttest' : 'done') }} />
  } else if (phase === 'posttest') {
    content = <SurveyStep badge={t.postTestBadge} title={t.postTestTitle} questions={postTestQs} submitLabel={t.postTestSubmit} onSubmit={(a) => { setPostTest(a); setPhase('done') }} />
  } else {
    content = <SingleResultScreen project={project} run={run!} tester={tester} email={email} postTestAnswers={postTest} recording={record && rec.started} recordingBlob={recordingBlob} onReset={() => { setPhase('intro'); setTester(''); setEmail(''); setRun(null); setPostTest([]); setRecordingBlob(null) }} />
  }
  return <EngineRoot lang={lang}>{content}</EngineRoot>
}

// ── 對外:多版本綜合流程(A→B→C…)──────────────────────────────────────────
export function UsabilityTestAB<A>({ project, order = ['A', 'B'], password, record = false, defaultLang = 'zh', estimatedMinutes = 15 }: { project: UTProject<A>; order?: string[]; password?: string; record?: boolean; defaultLang?: Lang; estimatedMinutes?: number; /** @deprecated 已停用,傳了也不會送出任何資料。 */ submit?: SubmitConfig }) {
  const [lang, setLang] = useState<Lang>(defaultLang)
  const [unlocked, setUnlocked] = useState(!password)
  const [phase, setPhase] = useState<'intro' | 'run' | 'interstitial' | 'posttest' | 'done'>('intro')
  const [tester, setTester] = useState('')
  const [email, setEmail] = useState('')
  const [vIndex, setVIndex] = useState(0)
  const [runs, setRuns] = useState<VariantRun[]>([])
  const [postTest, setPostTest] = useState<SurveyAnswer[]>([])
  const [recordingBlob, setRecordingBlob] = useState<Blob | null>(null)
  const postTestQs = project.postTestSurvey ?? []
  const rec = useScreenRecorder()
  const t = tr(lang)

  function reset() { setPhase('intro'); setTester(''); setEmail(''); setVIndex(0); setRuns([]); setPostTest([]); setRecordingBlob(null) }
  const orderLabel = order.map((v) => `${t.version} ${v}`).join(' → ')

  useEffect(() => { if (phase === 'done') rec.stop().then(setRecordingBlob) }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  let content: ReactNode
  if (!unlocked) {
    content = <PasswordGate password={password ?? ""} lang={lang} onUnlock={() => setUnlocked(true)} />
  } else if (phase === 'intro') {
    content = (
      <IntroScreen
        project={project}
        badge={t.badgeCombined(order.join(' → '))}
        note={t.noteCombined(order.length, orderLabel, project.tasks.length)}
        record={record}
        estimatedMinutes={estimatedMinutes}
        tester={tester}
        email={email}
        lang={lang}
        onLangChange={setLang}
        onTesterChange={setTester}
        onEmailChange={setEmail}
        onStart={() => { if (tester.trim() && email.trim()) { if (record) rec.start(); setPhase('run') } }}
      />
    )
  } else if (phase === 'run') {
    const variant = order[vIndex]
    content = (
      <RunPhase
        key={variant}
        project={project}
        variant={variant}
        onDone={(r) => {
          setRuns((prev) => [...prev, r])
          if (vIndex >= order.length - 1) setPhase(postTestQs.length ? 'posttest' : 'done')
          else setPhase('interstitial')
        }}
      />
    )
  } else if (phase === 'interstitial') {
    const doneV = order[vIndex]
    const nextV = order[vIndex + 1]
    content = (
      <Interstitial
        badge={t.variantDone(doneV, vIndex + 1, order.length)} next={nextV} body={t.interBody(doneV, nextV)}
        onNext={() => { setVIndex(vIndex + 1); setPhase('run') }}
      />
    )
  } else if (phase === 'posttest') {
    content = <SurveyStep badge={t.postTestBadge} title={t.postTestTitle} questions={postTestQs} submitLabel={t.postTestSubmit} onSubmit={(a) => { setPostTest(a); setPhase('done') }} />
  } else {
    content = <CombinedResultScreen project={project} runs={runs} tester={tester} email={email} postTestAnswers={postTest} recording={record && rec.started} recordingBlob={recordingBlob} onReset={reset} />
  }
  return <EngineRoot lang={lang}>{content}</EngineRoot>
}

// ════════════════════════════════════════════════════════════════════════════
// 團體易用性測試:會議中由主持人一人操作 prototype,逐題問大家意見並代為勾選。
// 沒有成功率與量表;不使用語音辨識。全部內容只留在主持人的瀏覽器與匯出檔。
// ════════════════════════════════════════════════════════════════════════════
const OTHER_ID = '__other'
type GroupPick = { selected: boolean; note: string }
/** key = 版本/主題/題目;value = 每張卡片的勾選與附註。 */
type GroupAnswers = Record<string, Record<string, GroupPick>>
const NO_PICK: GroupPick = { selected: false, note: '' }

type GroupStep =
  | { kind: 'question'; key: string; variant: string; topic: GroupTopic; topicIndex: number; question: GroupQuestion; index: number; total: number }
  | { kind: 'interstitial'; vIndex: number }
  | { kind: 'wrapUp'; key: string; question: GroupQuestion; index: number; total: number }

const topicKey = (variant: string, topic: GroupTopic, q: GroupQuestion) => `${variant}/${topic.id}/${q.id}`
const wrapUpKey = (q: GroupQuestion) => `wrapUp/${q.id}`

/** 把整場攤平成一步一題,「上一步」才能跨主題、跨版本退回。 */
function groupSteps(project: UTGroupProject<any>, order: string[]): GroupStep[] {
  const steps: GroupStep[] = []
  const total = project.topics.reduce((n, topic) => n + topic.questions.length, 0)
  order.forEach((variant, vIndex) => {
    if (vIndex > 0) steps.push({ kind: 'interstitial', vIndex })
    let index = 0
    project.topics.forEach((topic, topicIndex) => topic.questions.forEach((question) => {
      steps.push({ kind: 'question', key: topicKey(variant, topic, question), variant, topic, topicIndex, question, index: index++, total })
    }))
  })
  const wrapUp = project.wrapUp ?? []
  wrapUp.forEach((question, index) => steps.push({ kind: 'wrapUp', key: wrapUpKey(question), question, index, total: wrapUp.length }))
  return steps
}

// ── 選項卡片:整張可點選(複選),附註獨立於勾選狀態、寫了就一定會匯出 ─────────────
function OptionCard({ label, description, pick, other = false, onChange }: { label: string; description?: string; pick: GroupPick; other?: boolean; onChange: (p: GroupPick) => void }) {
  const t = tr(useLang())
  const id = useId()
  const [noteOpen, setNoteOpen] = useState(false)
  const showNote = noteOpen || !!pick.note || (other && pick.selected)
  const { selected } = pick
  return (
    <div
      className="rounded-lg border"
      style={{
        borderColor: selected ? 'var(--primary)' : 'var(--color-neutral-5)',
        backgroundColor: selected ? 'var(--primary-subtle)' : 'var(--surface)',
        boxShadow: selected ? '0 0 0 1px var(--primary)' : undefined,
        transition: 'background-color 120ms, border-color 120ms, box-shadow 120ms',
      }}
    >
      <div className="flex items-start gap-2">
        <label htmlFor={id} className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 p-3">
          <Checkbox
            id={id}
            checked={selected}
            style={{ marginTop: 3 }}
            onCheckedChange={(v) => {
              onChange({ ...pick, selected: v === true })
              if (other) setNoteOpen(v === true)
            }}
          />
          <span className="min-w-0 flex-1">
            <span className="block text-foreground" style={{ fontSize: 15, fontWeight: selected ? 600 : 500, lineHeight: '140%' }}>{label}</span>
            {description && <span className="mt-0.5 block text-fg-secondary" style={{ fontSize: 12, lineHeight: '145%' }}>{description}</span>}
          </span>
        </label>
        {!other && !showNote && (
          <Button variant="text" size="sm" startIcon={PencilLine} aria-label={t.grpNoteFor(label)} onClick={() => setNoteOpen(true)} style={{ margin: 8 }}>
            {t.grpNote}
          </Button>
        )}
      </div>
      {showNote && (
        <div className="px-3 pb-3">
          <Textarea
            rows={2}
            style={{ display: 'block' }}
            autoFocus={noteOpen}
            aria-label={other ? t.grpOther : t.grpNoteFor(label)}
            placeholder={other ? t.grpOtherPh : t.grpNotePh}
            value={pick.note}
            onChange={(e) => onChange({ selected: other || selected, note: e.target.value })}
          />
        </div>
      )}
    </div>
  )
}

// ── 一題:題目 + 選項卡片(引擎自動附加「其他」)────────────────────────────────
function GroupQuestionView({ question, picks, columns, onChange }: { question: GroupQuestion; picks: Record<string, GroupPick>; columns: 1 | 2; onChange: (optionId: string, pick: GroupPick) => void }) {
  const lang = useLang()
  const t = tr(lang)
  const promptId = useId()
  const picked = Object.values(picks).filter((p) => p.selected).length
  return (
    <div role="group" aria-labelledby={promptId}>
      <p id={promptId} className="text-foreground" style={{ fontSize: columns === 2 ? 20 : 16, fontWeight: 600, lineHeight: '145%' }}>{L(question.prompt, lang)}</p>
      <p className="mt-1 text-fg-secondary" style={{ fontSize: 12 }}>{picked ? t.grpPicked(picked) : t.grpMulti}</p>
      <div className="mt-3 grid" style={{ gap: 10, alignItems: 'start', gridTemplateColumns: columns === 2 ? 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))' : 'minmax(0, 1fr)' }}>
        {question.options.map((o) => (
          <OptionCard key={o.id} label={L(o.label, lang)} description={L(o.description, lang)} pick={picks[o.id] ?? NO_PICK} onChange={(p) => onChange(o.id, p)} />
        ))}
        <OptionCard other label={t.grpOther} description={t.grpOtherDesc} pick={picks[OTHER_ID] ?? NO_PICK} onChange={(p) => onChange(OTHER_ID, p)} />
      </div>
    </div>
  )
}

function GroupNav({ last, onBack, onNext }: { last: boolean; onBack?: () => void; onNext: () => void }) {
  const t = tr(useLang())
  return (
    <div className="flex gap-2">
      <Button variant="tertiary" disabled={!onBack} onClick={onBack}>{t.grpBack}</Button>
      <Button variant="primary" className="flex-1" startIcon={last ? Check : ArrowRight} onClick={onNext}>{last ? t.finishSee : t.grpNext}</Button>
    </div>
  )
}

// ── 封面:日期自動帶入、人數選填,不問姓名 ─────────────────────────────────────
function GroupIntro({ project, order, record, estimatedMinutes, headcount, lang, onLangChange, onHeadcountChange, onStart }: { project: UTGroupProject<any>; order: string[]; record: boolean; estimatedMinutes: number; headcount: number | null; lang: Lang; onLangChange: (l: Lang) => void; onHeadcountChange: (n: number | null) => void; onStart: () => void }) {
  const t = tr(lang)
  const id = useId()
  return (
    <IntroShell
      title={project.title} goal={project.goal} badge={t.grpBadge(order.join(' → '))} estTime={t.grpEstTime(estimatedMinutes)}
      rulesTitle={t.grpRulesTitle} rules={[...t.grpRules, ...(project.instructions ?? []).map((s) => L(s, lang))]} lang={lang} onLangChange={onLangChange}
    >
      <IntroRow icon={record ? Video : VideoOff}>
        <p>{record ? t.grpRecNote : t.grpNoRecNote}</p>
        {record && <p style={{ color: 'var(--warning-text)', fontWeight: 600 }}>{t.envCaveat}</p>}
      </IntroRow>
      <IntroRow icon={CalendarDays} title={t.date}><p className="mt-0.5">{fmtDate(new Date())}</p></IntroRow>

      <label htmlFor={id} className="mt-6 block" style={{ marginBottom: 6, fontSize: 13, fontWeight: 600 }}>{t.grpHeadcount}</label>
      <NumberInput
        id={id} inputMode="numeric" placeholder={t.grpHeadcountPh} value={headcount}
        onChange={(n) => onHeadcountChange(n && n > 0 ? Math.floor(n) : null)}
        onKeyDown={(e) => { if (e.key === 'Enter') onStart() }}
      />
      <Button variant="primary" className="mt-4 w-full" onClick={onStart}>{t.grpStart}</Button>
    </IntroShell>
  )
}

// ── 結果整理:同一題的各版本排在一起,方便比較 ──────────────────────────────────
type GroupFinding = { topic: string; topicNo: number | null; question: string; variant: string | null; options: ({ label: string } & GroupPick)[] }
function groupFindings(project: UTGroupProject<any>, order: string[], answers: GroupAnswers, lang: Lang): GroupFinding[] {
  const t = tr(lang)
  const options = (q: GroupQuestion, key: string) => [...q.options.map((o) => ({ id: o.id, label: L(o.label, lang) })), { id: OTHER_ID, label: t.grpOther }]
    .map(({ id, label }) => ({ label, ...(answers[key]?.[id] ?? NO_PICK) }))
  return [
    ...project.topics.flatMap((topic, i) => topic.questions.flatMap((q) => order.map((variant) => ({
      topic: L(topic.title, lang), topicNo: i + 1, question: L(q.prompt, lang), variant, options: options(q, topicKey(variant, topic, q)),
    })))),
    ...(project.wrapUp ?? []).map((q) => ({ topic: t.grpWrapUp, topicNo: null, question: L(q.prompt, lang), variant: null, options: options(q, wrapUpKey(q)) })),
  ]
}

function GroupResultScreen({ project, order, answers, headcount, startedAt, finishedAt, recording, recordingBlob, onEdit, onReset }: { project: UTGroupProject<any>; order: string[]; answers: GroupAnswers; headcount: number | null; startedAt: Date; finishedAt: Date; recording: boolean; recordingBlob: Blob | null; onEdit: () => void; onReset: () => void }) {
  const lang = useLang()
  const t = tr(lang)
  const findings = groupFindings(project, order, answers, lang)
  const people = headcount ? t.grpPeople(headcount) : t.blank
  const orderText = order.map((v) => `${v}(${L(project.variants[v].label, lang)})`).join(' → ')
  const fileBase = `UT-${project.id}-group-${order.join('')}-${fmtDate(startedAt)}`

  function excel() {
    downloadExcel(`${fileBase}.xls`, [
      [t.xName, L(project.title, lang)],
      [t.xType, t.xTypeGroup],
      [t.xDate, fmtDateTime(startedAt)],
      [t.xHeadcount, headcount ?? t.blank],
      [t.xOrder, orderText],
      [t.xDurationMin, durationMin(startedAt, finishedAt)],
      [],
      [t.xTopic, t.xQuestion, t.xVersion, t.xOption, t.xPicked, t.xNote],
      ...findings.flatMap((f) => f.options.map((o) => [f.topicNo ? `${f.topicNo}. ${f.topic}` : f.topic, f.question, f.variant ?? '—', o.label, o.selected ? '✓' : '', o.note.trim()])),
    ])
  }
  const shown = (f: GroupFinding) => f.options.filter((o) => o.selected || o.note.trim())
  function text() {
    const lines = [
      `${t.xName}:${L(project.title, lang)}`,
      `${t.xType}:${t.xTypeGroup}`,
      `${t.xDate}:${fmtDateTime(startedAt)}`,
      `${t.xHeadcount}:${people}`,
      `${t.xOrder}:${orderText}`,
      `${t.duration}:${t.durationVal(durationMin(startedAt, finishedAt))}`,
    ]
    findings.forEach((f, i) => {
      const prev = findings[i - 1]
      const newTopic = prev?.topicNo !== f.topicNo
      if (newTopic) lines.push('', f.topicNo ? `${f.topicNo}. ${f.topic}` : f.topic)
      if (newTopic || f.variant === order[0] || !f.variant) lines.push(`  ${f.question}`)
      if (f.variant) lines.push(`    ${t.version} ${f.variant}`)
      const items = shown(f)
      if (!items.length) lines.push(`      ${t.grpNonePicked}`)
      items.forEach((o) => lines.push(`      ${o.selected ? '✓' : `(${t.grpUnpicked})`} ${o.label}${o.note.trim() ? ` — ${o.note.trim().replace(/\n/g, '\n        ')}` : ''}`))
    })
    copyToClipboard(lines.join('\n'))
  }
  const toasts = useAutoDeliver({ excel, recordingBase: fileBase, recording, recordingBlob, lang })

  return (
    <>
      <ResultShell badge={t.grpResultBadge(order.join(' → '))}>
        <div className="flex items-start gap-3">
          <h1 className="min-w-0 flex-1 text-foreground" style={{ fontSize: 22, fontWeight: 600, lineHeight: '130%' }}>{L(project.title, lang)}</h1>
          <Button variant="tertiary" size="sm" startIcon={PencilLine} onClick={onEdit}>{t.grpEdit}</Button>
        </div>
        <div className="mt-4 grid grid-cols-2 text-fg-secondary" style={{ fontSize: 13, columnGap: 16, rowGap: 8 }}>
          <div><span className="text-fg-muted">{t.date}:</span> {fmtDateTime(startedAt)}</div>
          <div><span className="text-fg-muted">{t.xHeadcount}:</span> {people}</div>
          <div style={{ gridColumn: '1 / -1' }}><span className="text-fg-muted">{t.version}:</span> {orderText}</div>
          <div><span className="text-fg-muted">{t.duration}:</span> {t.durationVal(durationMin(startedAt, finishedAt))}</div>
        </div>

        {findings.map((f, i) => {
          const newTopic = findings[i - 1]?.topicNo !== f.topicNo
          const newQuestion = newTopic || f.variant === order[0] || !f.variant
          const items = shown(f)
          return (
            <div key={i}>
              {newTopic && (
                <p className="border-b border-border pb-2 text-foreground" style={{ marginTop: 28, fontSize: 15, fontWeight: 700, lineHeight: '145%' }}>
                  {f.topicNo ? `${f.topicNo}. ${f.topic}` : f.topic}
                </p>
              )}
              {newQuestion && <p className="mt-4 text-foreground" style={{ fontSize: 14, fontWeight: 600, lineHeight: '145%' }}>{f.question}</p>}
              <div className="mt-2 flex items-start gap-3">
                {f.variant && <Chip tone="info" className="shrink-0">{t.version} {f.variant}</Chip>}
                <ul className="min-w-0 flex-1 space-y-2" style={{ fontSize: 13, lineHeight: '150%' }}>
                  {!items.length && <li className="text-fg-muted">{t.grpNonePicked}</li>}
                  {items.map((o, j) => (
                    <li key={j}>
                      <span className={o.selected ? 'text-foreground' : 'text-fg-secondary'} style={{ fontWeight: o.selected ? 600 : 400 }}>
                        {o.label}{!o.selected && `(${t.grpUnpicked})`}
                      </span>
                      {o.note.trim() && <p className="whitespace-pre-wrap text-fg-secondary">{o.note.trim()}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )
        })}
      </ResultShell>
      <ResultActionBar onExcel={excel} onCopyText={text} onReset={onReset} title={t.grpNoticeTitle} desc={t.grpNoticeDesc} />
      <ToastHost toasts={toasts} />
    </>
  )
}

// ── 整場流程(封面 → 逐題討論 → 結果)──────────────────────────────────────────
function GroupSession({ project, order, record, estimatedMinutes, lang, onLangChange, onReset }: { project: UTGroupProject<any>; order: string[]; record: boolean; estimatedMinutes: number; lang: Lang; onLangChange: (l: Lang) => void; onReset: () => void }) {
  const t = tr(lang)
  const steps = groupSteps(project, order)
  const [phase, setPhase] = useState<'intro' | 'run' | 'done'>('intro')
  const [stepIndex, setStepIndex] = useState(0)
  const [headcount, setHeadcount] = useState<number | null>(null)
  const [answers, setAnswers] = useState<GroupAnswers>({})
  const [showHint, setShowHint] = useState(true)
  const [span, setSpan] = useState({ start: new Date(), end: new Date() })
  const [recordingBlob, setRecordingBlob] = useState<Blob | null>(null)
  const [edited, setEdited] = useState(false)
  const rec = useScreenRecorder()
  const step = steps[stepIndex]
  const variant = step?.kind === 'question' ? step.variant : null

  // prototype 只在換版本時重畫:主持人打附註時才不會卡。操作事件在團體情境用不到。
  const prototype = useMemo(
    () => (variant ? project.variants[variant].render({ onAction: () => {} }) : null),
    [project, variant],
  )

  // 會議筆記只存在這個分頁,討論途中誤關或重整要先提醒。
  useEffect(() => {
    if (phase !== 'run') return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [phase])

  // 只在第一次到結果頁時停止錄影;之後返回修改不會再錄。
  useEffect(() => { if (phase === 'done' && !edited) rec.stop().then(setRecordingBlob) }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'intro') {
    return (
      <GroupIntro
        project={project} order={order} record={record} estimatedMinutes={estimatedMinutes}
        headcount={headcount} lang={lang} onLangChange={onLangChange} onHeadcountChange={setHeadcount}
        onStart={() => { if (record) rec.start(); setSpan({ start: new Date(), end: new Date() }); setPhase('run') }}
      />
    )
  }
  if (phase === 'done') {
    return (
      <GroupResultScreen
        project={project} order={order} answers={answers} headcount={headcount} startedAt={span.start} finishedAt={span.end}
        recording={record && rec.started && !edited} recordingBlob={recordingBlob}
        onEdit={() => { setEdited(true); setRecordingBlob(null); setPhase('run') }} onReset={onReset}
      />
    )
  }

  const last = stepIndex === steps.length - 1
  const back = stepIndex > 0 ? () => setStepIndex(stepIndex - 1) : undefined
  function next() {
    if (!last) { setStepIndex(stepIndex + 1); return }
    setSpan((s) => ({ ...s, end: new Date() }))
    setPhase('done')
  }

  if (step.kind === 'interstitial') {
    const nextV = order[step.vIndex]
    return <Interstitial badge={t.variantDone(order[step.vIndex - 1], step.vIndex, order.length)} next={nextV} body={t.grpInterBody(nextV)} onNext={next} onBack={back} />
  }

  const { key, question } = step
  const questionView = (columns: 1 | 2) => (
    <GroupQuestionView
      key={key} question={question} picks={answers[key] ?? {}} columns={columns}
      onChange={(optionId, pick) => setAnswers((prev) => ({ ...prev, [key]: { ...prev[key], [optionId]: pick } }))}
    />
  )
  if (step.kind === 'wrapUp') {
    return (
      <CenterScroll>
        <div className="w-full rounded-xl border border-border bg-surface p-8" style={{ maxWidth: 840, boxShadow: SHADOW }}>
          <Chip tone="info" className="mb-3">{t.grpWrapUp} {step.index + 1} / {step.total}</Chip>
          {questionView(2)}
          <div className="mt-6"><GroupNav last={last} onBack={back} onNext={next} /></div>
        </div>
      </CenterScroll>
    )
  }
  return (
    <div className="relative h-screen w-full">
      <div key={step.variant} className="h-full w-full">{prototype}</div>
      <FloatingStatus variant={step.variant} />
      <FloatingPanel
        title={t.grpPanel} count={`${step.index + 1} / ${step.total}`} width={420}
        dragHint={t.grpDragHint} showHint={showHint} onDismissHint={() => setShowHint(false)}
      >
        <div key={key} className="min-h-0 flex-1 overflow-y-auto p-4">
          <ProgressBar value={(step.index / step.total) * 100} height={6} />
          <p className="mt-3 text-fg-secondary" style={{ fontSize: 12 }}>{t.grpTopic(step.topicIndex + 1, project.topics.length)}</p>
          <p className="text-foreground" style={{ fontSize: 14, fontWeight: 500, lineHeight: '150%' }}>{L(step.topic.title, lang)}</p>
          {step.topic.hint && <p className="mt-1 text-fg-secondary" style={{ fontSize: 12, lineHeight: '145%' }}>{L(step.topic.hint, lang)}</p>}
          <div className="mt-3 border-t border-border pt-3">{questionView(1)}</div>
        </div>
        <div className="shrink-0 border-t border-border p-3"><GroupNav last={last} onBack={back} onNext={next} /></div>
      </FloatingPanel>
    </div>
  )
}

// ── 對外:團體易用性測試 ────────────────────────────────────────────────────
export function UsabilityTestGroup<A>({ project, order, password, record = false, defaultLang = 'zh', estimatedMinutes = 30 }: { project: UTGroupProject<A>; /** 討論順序,預設依 variants 的順序;只看一版就給一個。 */ order?: string[]; password?: string; record?: boolean; defaultLang?: Lang; estimatedMinutes?: number }) {
  const [lang, setLang] = useState<Lang>(defaultLang)
  const [unlocked, setUnlocked] = useState(!password)
  const [session, setSession] = useState(0)
  return (
    <EngineRoot lang={lang}>
      {unlocked
        ? <GroupSession key={session} project={project} order={order ?? Object.keys(project.variants)} record={record} estimatedMinutes={estimatedMinutes} lang={lang} onLangChange={setLang} onReset={() => setSession((n) => n + 1)} />
        : <PasswordGate password={password ?? ''} lang={lang} onUnlock={() => setUnlocked(true)} />}
    </EngineRoot>
  )
}
