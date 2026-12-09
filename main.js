'use strict';

const {
  Modal,
  Notice,
  Platform,
  Plugin,
  PluginSettingTab,
  Setting,
  TFile,
  getLanguage,
  normalizePath,
  setIcon,
} = require('obsidian');

const DATE_MS = 24 * 60 * 60 * 1000;
const SUPPORTED_LOCALES = ['en', 'zh', 'de', 'ru', 'ja'];
const SUPPORTED_TONES = ['casual', 'standard', 'formal'];
const WEEKDAYS = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  zh: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
  de: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
  ja: ['日', '月', '火', '水', '木', '金', '土'],
};

const TASK_LINE_RE = /^(\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\]\s+)(\S.*)$/;
const INLINE_TOKEN_RE = /(\[\[[^\]|]+(?:\|[^\]]+)?\]\]|\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\((?:https?:\/\/|mailto:)[^)\s]+\))/g;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const DEFAULT_SETTINGS = {
  language: 'auto',
  notePath: 'Waiting On.md',
  defaultFollowUpDays: 3,
  nudgeSnoozeDays: 3,
  messageTone: 'standard', // 'casual' | 'standard' | 'formal'
  customTemplate: '',
  showStatusBar: true,
};

const MESSAGES = {
  en: {
    pluginTitle: 'Waiting On',
    ribbonTitle: 'Open Waiting On',
    cmdOpenBoard: 'Open board',
    cmdAddItem: 'Add item',
    cmdTrackLine: 'Track current line or selection',
    cmdCopyDue: 'Copy due follow-ups summary',
    modalTitle: 'Waiting On',
    statusBarDue: n => `${n} follow-up due`,
    statusBarActive: n => `${n} waiting`,
    summaryDue: (due, active) => `${due} due · ${active} active`,
    summaryAllClear: active => (active > 0 ? `${active} active · none due` : 'All clear'),
    toneCasual: 'Casual',
    toneStandard: 'Polite',
    toneFormal: 'Formal',
    btnAddToggle: 'Add',
    btnOpenNoteTitle: 'Open Waiting On note',
    btnSettingsTitle: 'Plugin settings',
    btnUndo: 'Undo',
    formHeadingAdd: 'Add waiting item',
    formHeadingEdit: 'Edit waiting item',
    labelWho: 'Who',
    placeholderWho: 'e.g. Alex, Design Team',
    labelWhat: 'Waiting for',
    placeholderWhat: 'e.g. Send Q4 budget feedback',
    labelFollowUp: 'Follow-up date',
    presetDays: d => `+${d}d`,
    presetNone: 'None',
    labelSource: 'Linked note',
    btnClearSource: 'Remove link',
    btnSubmitAdd: 'Add item',
    btnSubmitSave: 'Save changes',
    btnCancel: 'Cancel',
    tabActive: n => `Active (${n})`,
    tabDue: n => `Due (${n})`,
    tabResolved: n => `Resolved (${n})`,
    filterAllPeople: 'All',
    btnCopyPersonAll: (person, n) => `Copy all for @${person} (${n})`,
    unassignedLabel: 'Unassigned',
    badgeOverdue: d => `${d}d overdue`,
    badgeDueToday: 'Follow up today',
    badgeUpcoming: d => `In ${d}d`,
    badgeNoDate: 'No follow-up date',
    badgeWaitingDays: d => (d === 0 ? 'Added today' : `${d}d waiting`),
    badgeNudged: n => `Nudged ${n}×`,
    badgeResolved: (date, days) => (days != null ? `Resolved ${date} · waited ${days}d` : `Resolved ${date}`),
    btnCopyFollowUp: 'Copy follow-up',
    btnNudged: d => `Nudged (+${d}d)`,
    btnSnooze: d => `Snooze (+${d}d)`,
    btnReceived: 'Received',
    btnReopen: 'Reopen',
    btnEditTitle: 'Edit item',
    btnDeleteTitle: 'Delete item',
    emptyActiveTitle: 'Nothing waiting right now',
    emptyActiveDesc: 'Add replies, approvals, or delegated tasks you are waiting on so nothing slips through the cracks.',
    emptyDueTitle: 'No follow-ups due today',
    emptyDueDesc: 'Every active item is still within its follow-up window.',
    emptyResolvedTitle: 'No resolved items yet',
    emptyResolvedDesc: 'Items marked as received will appear here.',
    btnShowActive: 'Show all active',
    btnAddFirst: 'Add waiting item',
    noticeRequiredWhat: 'Please enter what you are waiting for.',
    noticeAdded: 'Added to Waiting On.',
    noticeSaved: 'Updated waiting item.',
    noticeCopied: 'Follow-up message copied to clipboard.',
    noticeCopiedBatch: (person, n) => `Copied ${n} follow-up item(s) for @${person}.`,
    noticeCopiedSummary: n => `Copied ${n} due follow-up(s) to clipboard.`,
    noticeNoDueToCopy: 'No due or overdue follow-ups to copy.',
    noticeClipboardFail: 'Could not access clipboard.',
    noticeNudged: d => `Marked nudged and moved follow-up +${d}d.`,
    noticeSnoozed: d => `Snoozed follow-up by +${d}d.`,
    noticeResolved: 'Marked as received.',
    noticeReopened: 'Moved back to active.',
    noticeDeleted: 'Deleted item.',
    noticeUndoOk: 'Undid last change.',
    noticeUndoFail: 'Could not undo because the note was modified externally.',
    noticeConflict: 'The note changed externally — please refresh and try again.',
    dueSummaryHeader: date => `Follow-ups due (${date}):`,
    // Settings (Sentence case)
    settingsStorageHeading: 'Language and storage',
    settingsLanguageName: 'Display language',
    settingsLanguageDesc: 'Choose the interface and message language, or follow the app language.',
    settingsLanguageAuto: 'Auto (follow app language)',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文 (Simplified Chinese)',
    settingsLanguageDe: 'Deutsch (German)',
    settingsLanguageRu: 'Русский (Russian)',
    settingsLanguageJa: '日本語 (Japanese)',
    settingsNotePathName: 'Waiting On note path',
    settingsNotePathDesc: 'Plain Markdown note where active and resolved waiting items are stored.',
    settingsStatusBarName: 'Show due count in status bar',
    settingsStatusBarDesc: 'Display pending follow-up count in the desktop status bar.',
    settingsDefaultsHeading: 'Follow-up defaults',
    settingsFollowUpDaysName: 'Default follow-up interval (days)',
    settingsFollowUpDaysDesc: 'Days from today pre-filled when adding a new item (1–30).',
    settingsSnoozeDaysName: 'Nudge and snooze interval (days)',
    settingsSnoozeDaysDesc: 'Days added when clicking Nudged or Snooze (1–30).',
    settingsToneName: 'Default message tone',
    settingsToneDesc: 'Tone used when generating one-tap follow-up messages.',
    settingsCustomTemplateName: 'Custom follow-up message template',
    settingsCustomTemplateDesc: 'Optional override for single-item messages. Placeholders: {{person}}, {{item}}, {{days}}, {{since}}. Leave blank for built-in localized templates.',
    settingsCustomTemplatePlaceholder: 'Hi {{person}}, checking in on "{{item}}" ({{days}}d ago).',
    settingsSupportHeading: 'Support development',
    settingsSupportName: 'Enjoying this plugin?',
    settingsSupportDesc: 'This plugin is free and open source. You can support ongoing maintenance via the funding link.',
    settingsSupportBtn: 'Support developer',
  },
  zh: {
    pluginTitle: 'Waiting On',
    ribbonTitle: '打开 Waiting On',
    cmdOpenBoard: '打开等待看板',
    cmdAddItem: '添加等待事项',
    cmdTrackLine: '将当前行或选中内容加入等待列表',
    cmdCopyDue: '复制到期跟进汇总',
    modalTitle: 'Waiting On',
    statusBarDue: n => `${n} 项待跟进`,
    statusBarActive: n => `${n} 项等待中`,
    summaryDue: (due, active) => `${due} 项到期 · ${active} 项进行中`,
    summaryAllClear: active => (active > 0 ? `${active} 项进行中 · 暂无到期` : '全部清空'),
    toneCasual: '轻松',
    toneStandard: '礼貌',
    toneFormal: '正式',
    btnAddToggle: '添加',
    btnOpenNoteTitle: '打开 Waiting On 笔记',
    btnSettingsTitle: '插件设置',
    btnUndo: '撤回',
    formHeadingAdd: '添加等待事项',
    formHeadingEdit: '编辑等待事项',
    labelWho: '对象',
    placeholderWho: '例如：Alex、设计团队',
    labelWhat: '等待内容',
    placeholderWhat: '例如：确认 Q4 预算反馈',
    labelFollowUp: '跟进日期',
    presetDays: d => `+${d}天`,
    presetNone: '无',
    labelSource: '关联笔记',
    btnClearSource: '移除链接',
    btnSubmitAdd: '添加事项',
    btnSubmitSave: '保存修改',
    btnCancel: '取消',
    tabActive: n => `等待中 (${n})`,
    tabDue: n => `待跟进 (${n})`,
    tabResolved: n => `已收到 (${n})`,
    filterAllPeople: '全部',
    btnCopyPersonAll: (person, n) => `一键复制 @${person} 全部 (${n})`,
    unassignedLabel: '未指定',
    badgeOverdue: d => `已超期 ${d} 天`,
    badgeDueToday: '今日跟进',
    badgeUpcoming: d => `${d} 天后`,
    badgeNoDate: '未设跟进日',
    badgeWaitingDays: d => (d === 0 ? '今天添加' : `已等 ${d} 天`),
    badgeNudged: n => `已催办 ${n} 次`,
    badgeResolved: (date, days) => (days != null ? `已于 ${date} 收到 · 共等 ${days} 天` : `已于 ${date} 收到`),
    btnCopyFollowUp: '复制跟进话术',
    btnNudged: d => `已催办 (+${d}天)`,
    btnSnooze: d => `延后 (+${d}天)`,
    btnReceived: '已收到',
    btnReopen: '重新打开',
    btnEditTitle: '编辑事项',
    btnDeleteTitle: '删除事项',
    emptyActiveTitle: '目前没有等待中的事项',
    emptyActiveDesc: '记录等待回复、审批或委派的事项，避免遗漏跟进。',
    emptyDueTitle: '今天没有到期跟进',
    emptyDueDesc: '所有等待中的事项都还在正常期限内。',
    emptyResolvedTitle: '暂无已收到事项',
    emptyResolvedDesc: '标记为“已收到”的事项会显示在这里。',
    btnShowActive: '查看全部等待中',
    btnAddFirst: '添加等待事项',
    noticeRequiredWhat: '请填写等待的内容。',
    noticeAdded: '已添加到 Waiting On。',
    noticeSaved: '已更新等待事项。',
    noticeCopied: '已复制跟进话术到剪贴板。',
    noticeCopiedBatch: (person, n) => `已复制 @${person} 的 ${n} 条汇总跟进话术。`,
    noticeCopiedSummary: n => `已复制 ${n} 条到期跟进汇总。`,
    noticeNoDueToCopy: '当前没有到期或超期的跟进事项。',
    noticeClipboardFail: '无法访问剪贴板。',
    noticeNudged: d => `已记录催办，并将跟进日期推后 ${d} 天。`,
    noticeSnoozed: d => `已将跟进日期延后 ${d} 天。`,
    noticeResolved: '已标记为收到。',
    noticeReopened: '已恢复到等待中。',
    noticeDeleted: '已删除事项。',
    noticeUndoOk: '已撤回上一步操作。',
    noticeUndoFail: '笔记已被外部修改，无法撤回。',
    noticeConflict: '笔记已被外部修改，请刷新后重试。',
    dueSummaryHeader: date => `待跟进事项汇总（${date}）：`,
    settingsStorageHeading: '语言与存储',
    settingsLanguageName: '显示语言',
    settingsLanguageDesc: '选择界面与跟进话术语言，或跟随应用语言。',
    settingsLanguageAuto: '自动（跟随应用语言）',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文',
    settingsLanguageDe: 'Deutsch',
    settingsLanguageRu: 'Русский',
    settingsLanguageJa: '日本語',
    settingsNotePathName: 'Waiting On 笔记路径',
    settingsNotePathDesc: '用于保存等待中与已收到事项的纯 Markdown 笔记。',
    settingsStatusBarName: '在状态栏显示待跟进数',
    settingsStatusBarDesc: '在桌面端底部状态栏显示到期跟进数量。',
    settingsDefaultsHeading: '跟进默认设置',
    settingsFollowUpDaysName: '默认跟进间隔（天）',
    settingsFollowUpDaysDesc: '添加新事项时默认预填的跟进天数（1–30）。',
    settingsSnoozeDaysName: '催办 / 延后天数',
    settingsSnoozeDaysDesc: '点击“已催办”或“延后”时增加的天数（1–30）。',
    settingsToneName: '默认话术语气',
    settingsToneDesc: '生成一键复制跟进消息时的默认语气。',
    settingsCustomTemplateName: '自定义单条跟进模板',
    settingsCustomTemplateDesc: '可选覆盖内置模板。可用占位符：{{person}}、{{item}}、{{days}}、{{since}}。留空则使用内置多语言模板。',
    settingsCustomTemplatePlaceholder: '{{person}} 你好，想跟进一下「{{item}}」的进度（已等 {{days}} 天）。',
    settingsSupportHeading: '支持开发',
    settingsSupportName: '喜欢这个插件吗？',
    settingsSupportDesc: '本插件免费且开源，您可以通过赞助链接支持后续维护。',
    settingsSupportBtn: '支持开发者',
  },
  de: {
    pluginTitle: 'Waiting On',
    ribbonTitle: 'Waiting On öffnen',
    cmdOpenBoard: 'Übersicht öffnen',
    cmdAddItem: 'Eintrag hinzufügen',
    cmdTrackLine: 'Aktuelle Zeile oder Auswahl nachverfolgen',
    cmdCopyDue: 'Fällige Rückfragen kopieren',
    modalTitle: 'Waiting On',
    statusBarDue: n => `${n} fällig`,
    statusBarActive: n => `${n} offen`,
    summaryDue: (due, active) => `${due} fällig · ${active} aktiv`,
    summaryAllClear: active => (active > 0 ? `${active} aktiv · nichts fällig` : 'Alles erledigt'),
    toneCasual: 'Locker',
    toneStandard: 'Höflich',
    toneFormal: 'Formell',
    btnAddToggle: 'Neu',
    btnOpenNoteTitle: 'Waiting On-Notiz öffnen',
    btnSettingsTitle: 'Plugin-Einstellungen',
    btnUndo: 'Rückgängig',
    formHeadingAdd: 'Wartenden Punkt hinzufügen',
    formHeadingEdit: 'Punkt bearbeiten',
    labelWho: 'Wer',
    placeholderWho: 'z. B. Alex, Design-Team',
    labelWhat: 'Worauf wartest du',
    placeholderWhat: 'z. B. Feedback zum Q4-Budget',
    labelFollowUp: 'Nachfassen am',
    presetDays: d => `+${d}T`,
    presetNone: 'Kein Datum',
    labelSource: 'Verknüpfte Notiz',
    btnClearSource: 'Link entfernen',
    btnSubmitAdd: 'Hinzufügen',
    btnSubmitSave: 'Speichern',
    btnCancel: 'Abbrechen',
    tabActive: n => `Aktiv (${n})`,
    tabDue: n => `Fällig (${n})`,
    tabResolved: n => `Erhalten (${n})`,
    filterAllPeople: 'Alle',
    btnCopyPersonAll: (person, n) => `Alle für @${person} kopieren (${n})`,
    unassignedLabel: 'Ohne Person',
    badgeOverdue: d => `${d} T. überfällig`,
    badgeDueToday: 'Heute nachfassen',
    badgeUpcoming: d => `In ${d} T.`,
    badgeNoDate: 'Kein Datum',
    badgeWaitingDays: d => (d === 0 ? 'Heute erfasst' : `Wartet ${d} T.`),
    badgeNudged: n => `${n}× erinnert`,
    badgeResolved: (date, days) => (days != null ? `Erhalten ${date} · ${days} T. gewartet` : `Erhalten ${date}`),
    btnCopyFollowUp: 'Nachricht kopieren',
    btnNudged: d => `Erinnert (+${d}T)`,
    btnSnooze: d => `Später (+${d}T)`,
    btnReceived: 'Erhalten',
    btnReopen: 'Wieder öffnen',
    btnEditTitle: 'Bearbeiten',
    btnDeleteTitle: 'Löschen',
    emptyActiveTitle: 'Aktuell keine offenen Rückmeldungen',
    emptyActiveDesc: 'Erfasse Antworten, Freigaben oder delegierte Aufgaben, auf die du wartest.',
    emptyDueTitle: 'Heute keine Rückfragen fällig',
    emptyDueDesc: 'Alle aktiven Einträge liegen noch im Zeitplan.',
    emptyResolvedTitle: 'Noch keine abgeschlossenen Einträge',
    emptyResolvedDesc: 'Als erhalten markierte Einträge erscheinen hier.',
    btnShowActive: 'Alle aktiven anzeigen',
    btnAddFirst: 'Eintrag hinzufügen',
    noticeRequiredWhat: 'Bitte gib an, worauf du wartest.',
    noticeAdded: 'Zu Waiting On hinzugefügt.',
    noticeSaved: 'Eintrag aktualisiert.',
    noticeCopied: 'Nachfrage in die Zwischenablage kopiert.',
    noticeCopiedBatch: (person, n) => `${n} Punkte für @${person} kopiert.`,
    noticeCopiedSummary: n => `${n} fällige Punkte in die Zwischenablage kopiert.`,
    noticeNoDueToCopy: 'Keine fälligen oder überfälligen Punkte vorhanden.',
    noticeClipboardFail: 'Kein Zugriff auf die Zwischenablage.',
    noticeNudged: d => `Als erinnert markiert (+${d} Tage).`,
    noticeSnoozed: d => `Nachfassen um +${d} Tage verschoben.`,
    noticeResolved: 'Als erhalten markiert.',
    noticeReopened: 'Zurück zu Aktiv verschoben.',
    noticeDeleted: 'Eintrag gelöscht.',
    noticeUndoOk: 'Letzte Änderung rückgängig gemacht.',
    noticeUndoFail: 'Rückgängig fehlgeschlagen — Notiz wurde extern geändert.',
    noticeConflict: 'Die Notiz wurde extern geändert — bitte neu laden.',
    dueSummaryHeader: date => `Fällige Rückfragen (${date}):`,
    settingsStorageHeading: 'Sprache und Speicherort',
    settingsLanguageName: 'Anzeigesprache',
    settingsLanguageDesc: 'Wähle die Sprache für Oberfläche und Nachrichten oder folge der App-Sprache.',
    settingsLanguageAuto: 'Automatisch (App-Sprache)',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文',
    settingsLanguageDe: 'Deutsch',
    settingsLanguageRu: 'Русский',
    settingsLanguageJa: '日本語',
    settingsNotePathName: 'Pfad zur Waiting On-Notiz',
    settingsNotePathDesc: 'Markdown-Notiz zum Speichern aktiver und abgeschlossener Punkte.',
    settingsStatusBarName: 'Fällige Anzahl in Statusleiste anzeigen',
    settingsStatusBarDesc: 'Zeigt die Anzahl fälliger Rückfragen in der Desktop-Statusleiste.',
    settingsDefaultsHeading: 'Standardwerte für Rückfragen',
    settingsFollowUpDaysName: 'Standard-Intervall (Tage)',
    settingsFollowUpDaysDesc: 'Vorausgefüllte Tage bis zum Nachfassen bei neuen Einträgen (1–30).',
    settingsSnoozeDaysName: 'Erinnern-/Verschieben-Intervall (Tage)',
    settingsSnoozeDaysDesc: 'Tage, die bei „Erinnert“ oder „Später“ addiert werden (1–30).',
    settingsToneName: 'Standard-Tonfall',
    settingsToneDesc: 'Tonfall für automatisch erzeugte Nachfragen.',
    settingsCustomTemplateName: 'Eigene Nachrichtenvorlage',
    settingsCustomTemplateDesc: 'Optional für Einzeleinträge. Platzhalter: {{person}}, {{item}}, {{days}}, {{since}}. Leer lassen für integrierte Vorlagen.',
    settingsCustomTemplatePlaceholder: 'Hallo {{person}}, kurze Nachfrage zu „{{item}}“ (seit {{days}} T.).',
    settingsSupportHeading: 'Entwicklung unterstützen',
    settingsSupportName: 'Gefällt dir dieses Plugin?',
    settingsSupportDesc: 'Dieses Plugin ist kostenlos und Open Source. Du kannst die Weiterentwicklung unterstützen.',
    settingsSupportBtn: 'Entwicklung unterstützen',
  },
  ru: {
    pluginTitle: 'Waiting On',
    ribbonTitle: 'Открыть Waiting On',
    cmdOpenBoard: 'Открыть доску ожиданий',
    cmdAddItem: 'Добавить пункт ожидания',
    cmdTrackLine: 'Добавить текущую строку или выделение',
    cmdCopyDue: 'Скопировать список напоминаний',
    modalTitle: 'Waiting On',
    statusBarDue: n => `напомнить: ${n}`,
    statusBarActive: n => `в ожидании: ${n}`,
    summaryDue: (due, active) => `к напоминанию: ${due} · всего: ${active}`,
    summaryAllClear: active => (active > 0 ? `активно: ${active} · без срочных` : 'Всё чисто'),
    toneCasual: 'Дружеский',
    toneStandard: 'Вежливый',
    toneFormal: 'Деловой',
    btnAddToggle: 'Добавить',
    btnOpenNoteTitle: 'Открыть заметку Waiting On',
    btnSettingsTitle: 'Настройки плагина',
    btnUndo: 'Отменить',
    formHeadingAdd: 'Новый пункт ожидания',
    formHeadingEdit: 'Редактировать пункт',
    labelWho: 'От кого',
    placeholderWho: 'напр. Алексей, дизайн-команда',
    labelWhat: 'Что ждём',
    placeholderWhat: 'напр. Обратная связь по бюджету Q4',
    labelFollowUp: 'Напомнить',
    presetDays: d => `+${d}д`,
    presetNone: 'Без даты',
    labelSource: 'Связанная заметка',
    btnClearSource: 'Убрать ссылку',
    btnSubmitAdd: 'Добавить',
    btnSubmitSave: 'Сохранить',
    btnCancel: 'Отмена',
    tabActive: n => `В ожидании (${n})`,
    tabDue: n => `Напомнить (${n})`,
    tabResolved: n => `Получено (${n})`,
    filterAllPeople: 'Все',
    btnCopyPersonAll: (person, n) => `Скопировать всё для @${person} (${n})`,
    unassignedLabel: 'Без адресата',
    badgeOverdue: d => `просрочено ${d} дн.`,
    badgeDueToday: 'Напомнить сегодня',
    badgeUpcoming: d => `Через ${d} дн.`,
    badgeNoDate: 'Без даты',
    badgeWaitingDays: d => (d === 0 ? 'Добавлено сегодня' : `Ждём ${d} дн.`),
    badgeNudged: n => `Напоминали ${n}×`,
    badgeResolved: (date, days) => (days != null ? `Получено ${date} · ждали ${days} дн.` : `Получено ${date}`),
    btnCopyFollowUp: 'Скопировать текст',
    btnNudged: d => `Напомнил (+${d}д)`,
    btnSnooze: d => `Отложить (+${d}д)`,
    btnReceived: 'Получено',
    btnReopen: 'Вернуть',
    btnEditTitle: 'Редактировать',
    btnDeleteTitle: 'Удалить',
    emptyActiveTitle: 'Сейчас ничего не ждёте',
    emptyActiveDesc: 'Добавляйте ответы, согласования и поручения, чтобы ничего не потерялось.',
    emptyDueTitle: 'На сегодня напоминаний нет',
    emptyDueDesc: 'Все активные пункты ещё в пределах срока.',
    emptyResolvedTitle: 'Пока нет завершённых пунктов',
    emptyResolvedDesc: 'Пункты, отмеченные как полученные, появятся здесь.',
    btnShowActive: 'Показать все активные',
    btnAddFirst: 'Добавить пункт',
    noticeRequiredWhat: 'Укажите, чего именно вы ждёте.',
    noticeAdded: 'Добавлено в Waiting On.',
    noticeSaved: 'Пункт обновлён.',
    noticeCopied: 'Текст напоминания скопирован.',
    noticeCopiedBatch: (person, n) => `Скопировано пунктов для @${person}: ${n}.`,
    noticeCopiedSummary: n => `Скопировано срочных напоминаний: ${n}.`,
    noticeNoDueToCopy: 'Нет срочных или просроченных напоминаний.',
    noticeClipboardFail: 'Не удалось получить доступ к буферу обмена.',
    noticeNudged: d => `Напоминание отмечено, следующая дата +${d} дн.`,
    noticeSnoozed: d => `Отложено на +${d} дн.`,
    noticeResolved: 'Отмечено как полученное.',
    noticeReopened: 'Возвращено в активные.',
    noticeDeleted: 'Пункт удалён.',
    noticeUndoOk: 'Последнее действие отменено.',
    noticeUndoFail: 'Не удалось отменить — заметка изменена извне.',
    noticeConflict: 'Заметка изменена извне — обновите и попробуйте снова.',
    dueSummaryHeader: date => `Напоминания на ${date}:`,
    settingsStorageHeading: 'Язык и хранение',
    settingsLanguageName: 'Язык интерфейса',
    settingsLanguageDesc: 'Выберите язык интерфейса и сообщений или используйте язык приложения.',
    settingsLanguageAuto: 'Авто (как в приложении)',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文',
    settingsLanguageDe: 'Deutsch',
    settingsLanguageRu: 'Русский',
    settingsLanguageJa: '日本語',
    settingsNotePathName: 'Путь к заметке Waiting On',
    settingsNotePathDesc: 'Markdown-заметка для хранения активных и полученных пунктов.',
    settingsStatusBarName: 'Показывать счётчик в строке состояния',
    settingsStatusBarDesc: 'Отображать число напоминаний в нижней панели (на компьютере).',
    settingsDefaultsHeading: 'Параметры напоминаний',
    settingsFollowUpDaysName: 'Интервал напоминания по умолчанию (дн.)',
    settingsFollowUpDaysDesc: 'Количество дней до напоминания при создании пункта (1–30).',
    settingsSnoozeDaysName: 'Шаг переноса при напоминании / отсрочке (дн.)',
    settingsSnoozeDaysDesc: 'Сколько дней добавлять по кнопкам «Напомнил» и «Отложить» (1–30).',
    settingsToneName: 'Тон сообщения по умолчанию',
    settingsToneDesc: 'Тон для готовых текстов напоминаний.',
    settingsCustomTemplateName: 'Свой шаблон сообщения',
    settingsCustomTemplateDesc: 'Необязательная замена встроенного шаблона. Переменные: {{person}}, {{item}}, {{days}}, {{since}}.',
    settingsCustomTemplatePlaceholder: 'Привет, {{person}}! Уточняю статус по «{{item}}» ({{days}} дн.).',
    settingsSupportHeading: 'Поддержать разработку',
    settingsSupportName: 'Нравится плагин?',
    settingsSupportDesc: 'Плагин бесплатный и с открытым исходным кодом. Вы можете поддержать его развитие.',
    settingsSupportBtn: 'Поддержать разработчика',
  },
  ja: {
    pluginTitle: 'Waiting On',
    ribbonTitle: 'Waiting On を開く',
    cmdOpenBoard: '待ち一覧を開く',
    cmdAddItem: '待ち項目を追加する',
    cmdTrackLine: '現在の行・選択範囲を待ち項目に追加する',
    cmdCopyDue: '確認時期が来た項目をまとめてコピーする',
    modalTitle: 'Waiting On',
    statusBarDue: n => `要確認 ${n}件`,
    statusBarActive: n => `待ち ${n}件`,
    summaryDue: (due, active) => `要確認 ${due}件 · 待ち ${active}件`,
    summaryAllClear: active => (active > 0 ? `待ち ${active}件 · 確認期限なし` : '待ち項目なし'),
    toneCasual: 'カジュアル',
    toneStandard: '丁寧',
    toneFormal: 'ビジネス',
    btnAddToggle: '追加',
    btnOpenNoteTitle: 'Waiting On ノートを開く',
    btnSettingsTitle: 'プラグイン設定',
    btnUndo: '元に戻す',
    formHeadingAdd: '待ち項目を追加',
    formHeadingEdit: '待ち項目を編集',
    labelWho: '相手',
    placeholderWho: '例：佐藤さん、デザインチーム',
    labelWhat: '待っている内容',
    placeholderWhat: '例：Q4予算案のフィードバック',
    labelFollowUp: '確認予定日',
    presetDays: d => `+${d}日`,
    presetNone: 'なし',
    labelSource: '関連ノート',
    btnClearSource: 'リンクを外す',
    btnSubmitAdd: '追加する',
    btnSubmitSave: '変更を保存',
    btnCancel: 'キャンセル',
    tabActive: n => `待ち中 (${n})`,
    tabDue: n => `要確認 (${n})`,
    tabResolved: n => `受領済み (${n})`,
    filterAllPeople: '全員',
    btnCopyPersonAll: (person, n) => `@${person} 宛てにまとめてコピー (${n})`,
    unassignedLabel: '相手未設定',
    badgeOverdue: d => `${d}日超過`,
    badgeDueToday: '今日確認',
    badgeUpcoming: d => `あと${d}日`,
    badgeNoDate: '確認日なし',
    badgeWaitingDays: d => (d === 0 ? '今日登録' : `${d}日経過`),
    badgeNudged: n => `リマインド ${n}回`,
    badgeResolved: (date, days) => (days != null ? `${date} 受領 · ${days}日待ち` : `${date} 受領`),
    btnCopyFollowUp: '確認文をコピー',
    btnNudged: d => `リマインド済 (+${d}日)`,
    btnSnooze: d => `延期 (+${d}日)`,
    btnReceived: '受領完了',
    btnReopen: '待ち中へ戻す',
    btnEditTitle: '編集',
    btnDeleteTitle: '削除',
    emptyActiveTitle: '待っている項目はありません',
    emptyActiveDesc: '返信・承認・依頼事項を登録しておくと、経過日数と確認タイミングをひと目で把握できます。',
    emptyDueTitle: '今日確認すべき項目はありません',
    emptyDueDesc: '進行中の項目はすべて確認予定日の範囲内です。',
    emptyResolvedTitle: '受領済みの項目はまだありません',
    emptyResolvedDesc: '「受領完了」にした項目はここに記録されます。',
    btnShowActive: 'すべての待ち中を見る',
    btnAddFirst: '待ち項目を追加する',
    noticeRequiredWhat: '待っている内容を入力してください。',
    noticeAdded: 'Waiting On に追加しました。',
    noticeSaved: '待ち項目を更新しました。',
    noticeCopied: '確認メッセージをコピーしました。',
    noticeCopiedBatch: (person, n) => `@${person} 宛ての確認メッセージ（${n}件）をコピーしました。`,
    noticeCopiedSummary: n => `要確認 ${n}件のまとめをコピーしました。`,
    noticeNoDueToCopy: '確認期限が来ている項目はありません。',
    noticeClipboardFail: 'クリップボードにコピーできませんでした。',
    noticeNudged: d => `リマインド済みとして記録し、確認予定日を +${d}日 にしました。`,
    noticeSnoozed: d => `確認予定日を +${d}日 延期しました。`,
    noticeResolved: '受領完了にしました。',
    noticeReopened: '待ち中へ戻しました。',
    noticeDeleted: '項目を削除しました。',
    noticeUndoOk: '直前の操作を元に戻しました。',
    noticeUndoFail: 'ノートが外部で変更されたため元に戻せませんでした。',
    noticeConflict: 'ノートが外部で変更されました。再読み込みしてお試しください。',
    dueSummaryHeader: date => `確認が必要な待ち項目（${date}）：`,
    settingsStorageHeading: '言語と保存先',
    settingsLanguageName: '表示言語',
    settingsLanguageDesc: '画面と確認メッセージの言語を選択するか、アプリの言語設定に追従します。',
    settingsLanguageAuto: '自動（アプリの言語に合わせる）',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文',
    settingsLanguageDe: 'Deutsch',
    settingsLanguageRu: 'Русский',
    settingsLanguageJa: '日本語',
    settingsNotePathName: 'Waiting On ノートパス',
    settingsNotePathDesc: '待ち中・受領済み項目を保存する標準Markdownノートです。',
    settingsStatusBarName: 'ステータスバーに要確認件数を表示',
    settingsStatusBarDesc: 'デスクトップ版の画面下部ステータスバーに件数を表示します。',
    settingsDefaultsHeading: '確認・リマインドの既定値',
    settingsFollowUpDaysName: '既定の確認予定日数',
    settingsFollowUpDaysDesc: '新規追加時に初期設定する確認予定日までの日数です（1〜30日）。',
    settingsSnoozeDaysName: 'リマインド済／延期の日数',
    settingsSnoozeDaysDesc: '「リマインド済」や「延期」を押したときに先送りする日数です（1〜30日）。',
    settingsToneName: '既定の確認メッセージトーン',
    settingsToneDesc: '1タップコピーで生成する確認文のトーンを選びます。',
    settingsCustomTemplateName: 'カスタム確認文テンプレート',
    settingsCustomTemplateDesc: '任意で単項目メッセージをカスタマイズできます。利用可能な変数：{{person}}、{{item}}、{{days}}、{{since}}。空欄なら内蔵の多言語テンプレートを使います。',
    settingsCustomTemplatePlaceholder: '{{person}}さん、「{{item}}」の件、ご確認よろしくお願いいたします（{{days}}日経過）。',
    settingsSupportHeading: '開発を支援',
    settingsSupportName: 'このプラグインが役立ちましたか？',
    settingsSupportDesc: '本プラグインは無料で公開しています。開発・保守の支援リンクから応援いただけます。',
    settingsSupportBtn: '開発者を支援する',
  },
};

function renderIcon(el, name) {
  if (typeof setIcon === 'function') setIcon(el, name);
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatLocalDate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function getTodayStr(now = new Date()) {
  return formatLocalDate(now);
}

function parseDateParts(dayStr) {
  if (!DATE_RE.test(String(dayStr || ''))) return null;
  const [y, m, d] = dayStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return { y, m, d, utcMs: dt.getTime() };
}

function addDays(dayStr, offsetDays) {
  const parts = parseDateParts(dayStr);
  if (!parts) return dayStr;
  const dt = new Date(parts.utcMs + offsetDays * DATE_MS);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function diffDays(fromDay, toDay) {
  const a = parseDateParts(fromDay);
  const b = parseDateParts(toDay);
  if (!a || !b) return null;
  return Math.round((b.utcMs - a.utcMs) / DATE_MS);
}

function formatDateHeading(dayStr, locale) {
  const parts = parseDateParts(dayStr);
  if (!parts) return dayStr;
  const dow = new Date(parts.y, parts.m - 1, parts.d).getDay();
  const names = WEEKDAYS[locale] || WEEKDAYS.en;
  return `${dayStr} (${names[dow]})`;
}

function detectObsidianLocale() {
  try {
    if (typeof getLanguage === 'function') {
      const lang = String(getLanguage() || '').trim().toLowerCase();
      if (lang) {
        const prefix = lang.split(/[-_]/)[0];
        if (SUPPORTED_LOCALES.includes(prefix)) return prefix;
      }
    }
  } catch {
    // fallback below
  }
  return 'en';
}

function resolveLocale(settingLang) {
  if (settingLang && settingLang !== 'auto' && SUPPORTED_LOCALES.includes(settingLang)) {
    return settingLang;
  }
  return detectObsidianLocale();
}

function clampInt(value, min, max, fallback) {
  const n = Number.parseInt(String(value), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function normalizeNotePath(rawPath, fallback) {
  const cleaned = String(rawPath || '').trim() || fallback;
  const withExt = cleaned.toLowerCase().endsWith('.md') ? cleaned : `${cleaned}.md`;
  return normalizePath(withExt);
}

function sanitizeSingleLine(text) {
  return String(text || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function sanitizePerson(rawPerson) {
  return sanitizeSingleLine(rawPerson).replace(/^@+/, '').trim();
}

function stripMarkdown(text) {
  return String(text || '')
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|mailto:)[^)\s]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatJapanesePerson(person, style) {
  const clean = sanitizePerson(person);
  if (!clean) return '';
  if (/(?:さん|様|さま|先生|君|くん|ちゃん|チーム|部|課|担当|各位)$/.test(clean)) {
    return clean;
  }
  return style === 'formal' ? `${clean}様` : `${clean}さん`;
}

function renderInlineMarkdown(container, text, onOpenLink) {
  INLINE_TOKEN_RE.lastIndex = 0;
  let lastIdx = 0;
  let match;
  while ((match = INLINE_TOKEN_RE.exec(text)) !== null) {
    if (match.index > lastIdx) {
      container.appendText(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith('[[')) {
      const inner = token.slice(2, -2);
      const pipe = inner.indexOf('|');
      const target = pipe >= 0 ? inner.slice(0, pipe).trim() : inner.trim();
      const label = pipe >= 0 ? inner.slice(pipe + 1).trim() : target.split('/').pop();
      const link = container.createEl('a', {
        cls: 'waiting-on-inline-link',
        text: label,
        href: '#',
      });
      link.addEventListener('click', evt => {
        evt.preventDefault();
        evt.stopPropagation();
        if (onOpenLink) onOpenLink(target);
      });
    } else if (token.startsWith('**')) {
      container.createEl('strong', { text: token.slice(2, -2) });
    } else if (token.startsWith('`')) {
      container.createEl('code', { text: token.slice(1, -1) });
    } else if (token.startsWith('[')) {
      const sep = token.indexOf('](');
      const label = token.slice(1, sep);
      const url = token.slice(sep + 2, -1);
      const a = container.createEl('a', {
        cls: 'waiting-on-inline-link',
        text: label,
        href: url,
      });
      a.setAttr('target', '_blank');
      a.setAttr('rel', 'noopener noreferrer');
    }
    lastIdx = match.index + token.length;
  }
  if (lastIdx < text.length) {
    container.appendText(text.slice(lastIdx));
  }
}

function parseMetaSegment(segment) {
  const meta = {
    since: '',
    followUp: '',
    nudged: 0,
    lastNudge: '',
    resolved: '',
    matchedAny: false,
  };
  const parts = segment.split(/[·・,;|]/).map(s => s.trim()).filter(Boolean);
  for (const part of parts) {
    let m;
    if ((m = part.match(/^(?:since|from|開始|自|seit|с)\s*[:：]\s*(\d{4}-\d{2}-\d{2})$/i))) {
      if (parseDateParts(m[1])) {
        meta.since = m[1];
        meta.matchedAny = true;
      }
    } else if ((m = part.match(/^(?:follow[- ]?up|due|確認|跟进|nachfassen|напомнить)\s*[:：]\s*(\d{4}-\d{2}-\d{2})$/i))) {
      if (parseDateParts(m[1])) {
        meta.followUp = m[1];
        meta.matchedAny = true;
      }
    } else if ((m = part.match(/^(?:nudged?|reminded?|催办|リマインド)\s*[:：]\s*(\d+)$/i))) {
      meta.nudged = Math.max(0, Number.parseInt(m[1], 10) || 0);
      meta.matchedAny = true;
    } else if ((m = part.match(/^(?:last[- ]?nudge)\s*[:：]\s*(\d{4}-\d{2}-\d{2})$/i))) {
      if (parseDateParts(m[1])) {
        meta.lastNudge = m[1];
        meta.matchedAny = true;
      }
    } else if ((m = part.match(/^(?:resolved|done|received|受領|完成)\s*[:：]\s*(\d{4}-\d{2}-\d{2})$/i))) {
      if (parseDateParts(m[1])) {
        meta.resolved = m[1];
        meta.matchedAny = true;
      }
    }
  }
  return meta;
}

function parseWaitingLine(rawLine, lineIndex, fallbackToday) {
  const match = rawLine.match(TASK_LINE_RE);
  if (!match) return null;

  const done = match[2].toLowerCase() === 'x';
  let body = match[4].trim();

  // 1. Extract optional trailing [[Source Note]] link
  let sourceLink = '';
  const trailingLinkMatch = body.match(/\s+\[\[([^\]|]+)(?:\|[^\]]+)?\]\]\s*$/);
  if (trailingLinkMatch) {
    sourceLink = trailingLinkMatch[1].trim();
    body = body.slice(0, trailingLinkMatch.index).trim();
  }

  // 2. Extract optional trailing metadata block (...)
  let meta = { since: '', followUp: '', nudged: 0, lastNudge: '', resolved: '', matchedAny: false };
  const parenMatch = body.match(/\s+\(([^()]+)\)\s*$/);
  if (parenMatch) {
    const parsed = parseMetaSegment(parenMatch[1]);
    if (parsed.matchedAny) {
      meta = parsed;
      body = body.slice(0, parenMatch.index).trim();
    }
  }

  // 3. Extract person prefix
  let person = '';
  let title = body;
  const boldPersonMatch = body.match(/^\*\*@([^*\n]+?)\*\*\s*(?:[—–\-:：]\s*|\s+)(.+)$/);
  const plainPersonDashMatch = body.match(/^@([^\s—–\-:：][^—–\-:：]{0,40}?)\s*[—–\-:：]\s*(.+)$/);
  const plainPersonSpaceMatch = body.match(/^@(\S+)\s+(.+)$/);

  if (boldPersonMatch) {
    person = sanitizePerson(boldPersonMatch[1]);
    title = boldPersonMatch[2].trim();
  } else if (plainPersonDashMatch) {
    person = sanitizePerson(plainPersonDashMatch[1]);
    title = plainPersonDashMatch[2].trim();
  } else if (plainPersonSpaceMatch) {
    person = sanitizePerson(plainPersonSpaceMatch[1]);
    title = plainPersonSpaceMatch[2].trim();
  }

  return {
    lineIndex,
    rawLine,
    done,
    person,
    title: title || body,
    since: meta.since || fallbackToday || '',
    followUp: meta.followUp || '',
    nudged: meta.nudged || 0,
    lastNudge: meta.lastNudge || '',
    resolved: meta.resolved || '',
    sourceLink,
  };
}

function serializeWaitingItem(item) {
  const checkbox = item.done ? '- [x]' : '- [ ]';
  const person = sanitizePerson(item.person);
  const title = sanitizeSingleLine(item.title);
  const head = person ? `**@${person}** — ${title}` : title;

  const metaParts = [];
  if (item.since && parseDateParts(item.since)) {
    metaParts.push(`since: ${item.since}`);
  }
  if (!item.done && item.followUp && parseDateParts(item.followUp)) {
    metaParts.push(`follow-up: ${item.followUp}`);
  }
  if (item.nudged > 0) {
    metaParts.push(`nudged: ${item.nudged}`);
  }
  if (item.lastNudge && parseDateParts(item.lastNudge)) {
    metaParts.push(`last-nudge: ${item.lastNudge}`);
  }
  if (item.done && item.resolved && parseDateParts(item.resolved)) {
    metaParts.push(`resolved: ${item.resolved}`);
  }

  const metaStr = metaParts.length ? ` (${metaParts.join(' · ')})` : '';
  const sourceStr = item.sourceLink ? ` [[${sanitizeSingleLine(item.sourceLink)}]]` : '';
  return `${checkbox} ${head}${metaStr}${sourceStr}`;
}

function parseWaitingMarkdown(content, fallbackToday) {
  const lines = String(content || '').replace(/\r\n/g, '\n').split('\n');
  const items = [];
  let inFrontmatter = false;
  let inFence = false;
  let fenceChar = '';

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (i === 0 && line.trim() === '---') {
      inFrontmatter = true;
      continue;
    }
    if (inFrontmatter) {
      if (line.trim() === '---' || line.trim() === '...') {
        inFrontmatter = false;
      }
      continue;
    }
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const ch = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = ch;
      } else if (ch === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      continue;
    }
    if (inFence) continue;

    const item = parseWaitingLine(line, i, fallbackToday);
    if (item) items.push(item);
  }
  return items;
}

function computeItemMeta(item, today) {
  const since = item.since || today;
  const endDay = item.done && item.resolved ? item.resolved : today;
  const rawWait = diffDays(since, endDay);
  const daysWaiting = rawWait != null ? Math.max(0, rawWait) : 0;

  if (item.done) {
    return {
      ...item,
      daysWaiting,
      status: 'resolved',
      daysOverdue: 0,
      daysUntil: null,
    };
  }

  if (item.followUp && parseDateParts(item.followUp)) {
    const delta = diffDays(today, item.followUp);
    if (delta < 0) {
      return {
        ...item,
        daysWaiting,
        status: 'overdue',
        daysOverdue: Math.abs(delta),
        daysUntil: delta,
      };
    }
    if (delta === 0) {
      return {
        ...item,
        daysWaiting,
        status: 'due-today',
        daysOverdue: 0,
        daysUntil: 0,
      };
    }
    return {
      ...item,
      daysWaiting,
      status: 'upcoming',
      daysOverdue: 0,
      daysUntil: delta,
    };
  }

  return {
    ...item,
    daysWaiting,
    status: 'no-date',
    daysOverdue: 0,
    daysUntil: null,
  };
}

function sortActiveItems(items) {
  const rank = { overdue: 0, 'due-today': 1, upcoming: 2, 'no-date': 3 };
  return [...items].sort((a, b) => {
    const rDiff = (rank[a.status] ?? 9) - (rank[b.status] ?? 9);
    if (rDiff !== 0) return rDiff;
    if (a.status === 'overdue') {
      if (b.daysOverdue !== a.daysOverdue) return b.daysOverdue - a.daysOverdue;
      return b.daysWaiting - a.daysWaiting;
    }
    if (a.status === 'upcoming') {
      if (a.daysUntil !== b.daysUntil) return a.daysUntil - b.daysUntil;
      return b.daysWaiting - a.daysWaiting;
    }
    return b.daysWaiting - a.daysWaiting;
  });
}

function sortResolvedItems(items) {
  return [...items].sort((a, b) => {
    const aDate = a.resolved || a.since || '';
    const bDate = b.resolved || b.since || '';
    if (aDate !== bDate) return bDate.localeCompare(aDate);
    return a.lineIndex - b.lineIndex;
  });
}

function createInitialMarkdown(firstLine) {
  const lines = ['# Waiting On', '', '## Active'];
  if (firstLine) lines.push(firstLine);
  lines.push('', '## Resolved', '');
  return lines.join('\n');
}

function findHeadingIndex(lines, headingName) {
  const target = headingName.toLowerCase();
  let inFrontmatter = false;
  let inFence = false;
  let fenceChar = '';
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (i === 0 && line.trim() === '---') {
      inFrontmatter = true;
      continue;
    }
    if (inFrontmatter) {
      if (line.trim() === '---' || line.trim() === '...') inFrontmatter = false;
      continue;
    }
    const fm = line.match(/^\s*(`{3,}|~{3,})/);
    if (fm) {
      const ch = fm[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = ch;
      } else if (ch === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      continue;
    }
    if (inFence) continue;
    const h = line.match(/^#{1,6}\s+(.+?)\s*$/);
    if (h && h[1].trim().toLowerCase() === target) return i;
  }
  return -1;
}

function insertLineUnderHeading(content, headingName, newLine) {
  const normalized = String(content || '').replace(/\r\n/g, '\n');
  if (!normalized.trim()) {
    return headingName.toLowerCase() === 'active'
      ? createInitialMarkdown(newLine)
      : `# Waiting On\n\n## Active\n\n## ${headingName}\n${newLine}\n`;
  }
  const lines = normalized.split('\n');
  const idx = findHeadingIndex(lines, headingName);
  if (idx >= 0) {
    lines.splice(idx + 1, 0, newLine);
    return lines.join('\n');
  }
  // Heading missing: append cleanly
  while (lines.length && lines[lines.length - 1].trim() === '') {
    lines.pop();
  }
  lines.push('', `## ${headingName}`, newLine, '');
  return lines.join('\n');
}

function locateLineIndex(lines, rawLine, preferredIndex) {
  if (preferredIndex >= 0 && preferredIndex < lines.length && lines[preferredIndex] === rawLine) {
    return preferredIndex;
  }
  const matches = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i] === rawLine) matches.push(i);
  }
  if (matches.length === 1) return matches[0];
  return -1;
}

function replaceLineInMarkdown(content, rawLine, preferredIndex, nextLine) {
  const lines = String(content || '').replace(/\r\n/g, '\n').split('\n');
  const idx = locateLineIndex(lines, rawLine, preferredIndex);
  if (idx < 0) return null;
  lines[idx] = nextLine;
  return lines.join('\n');
}

function removeLineFromMarkdown(content, rawLine, preferredIndex) {
  const lines = String(content || '').replace(/\r\n/g, '\n').split('\n');
  const idx = locateLineIndex(lines, rawLine, preferredIndex);
  if (idx < 0) return null;
  lines.splice(idx, 1);
  return lines.join('\n');
}

function moveLineToHeading(content, rawLine, preferredIndex, targetHeading, nextLine) {
  const removed = removeLineFromMarkdown(content, rawLine, preferredIndex);
  if (removed == null) return null;
  return insertLineUnderHeading(removed, targetHeading, nextLine);
}

function buildFollowUpMessage(item, locale, tone, customTemplate) {
  const lang = SUPPORTED_LOCALES.includes(locale) ? locale : 'en';
  const style = SUPPORTED_TONES.includes(tone) ? tone : 'standard';
  const cleanItem = stripMarkdown(item.title);
  const person = sanitizePerson(item.person);
  const days = item.daysWaiting != null ? item.daysWaiting : 0;
  const since = item.since || '';

  const tpl = String(customTemplate || '').trim();
  if (tpl) {
    return tpl
      .replace(/\{\{\s*person\s*\}\}/gi, person)
      .replace(/\{\{\s*item\s*\}\}/gi, cleanItem)
      .replace(/\{\{\s*days\s*\}\}/gi, String(days))
      .replace(/\{\{\s*since\s*\}\}/gi, since)
      .replace(/\s+/g, ' ')
      .trim();
  }

  if (lang === 'ja') {
    const addr = formatJapanesePerson(person, style);
    if (style === 'casual') {
      return addr
        ? `${addr}、「${cleanItem}」の件って今どんな感じかな？急ぎじゃないけど、時間あるときに教えてもらえると助かります！`
        : `「${cleanItem}」の件って今どんな感じかな？時間あるときに教えてもらえると助かります！`;
    }
    if (style === 'formal') {
      return addr
        ? `${addr}、お世話になっております。「${cleanItem}」の件につきまして、その後の進捗をご確認いただけますでしょうか。お忙しいところ恐縮ですが、よろしくお願いいたします。`
        : `お世話になっております。「${cleanItem}」の件につきまして、その後の進捗をご確認いただけますでしょうか。よろしくお願いいたします。`;
    }
    return addr
      ? `${addr}、お疲れさまです。「${cleanItem}」の件、お手すきの際にご確認いただけますと幸いです。よろしくお願いいたします。`
      : `お疲れさまです。「${cleanItem}」の件、お手すきの際にご確認いただけますと幸いです。よろしくお願いいたします。`;
  }

  if (lang === 'zh') {
    if (style === 'casual') {
      return person
        ? `${person}，问一下「${cleanItem}」现在进展怎么样啦？方便时回我一下就好～`
        : `问一下「${cleanItem}」现在进展怎么样啦？方便时回我一下就好～`;
    }
    if (style === 'formal') {
      return person
        ? `${person} 您好，冒昧打扰。想向您确认一下「${cleanItem}」目前的进展，如有更新烦请告知，非常感谢。`
        : `您好，冒昧打扰。想确认一下「${cleanItem}」目前的进展，如有更新烦请告知，非常感谢。`;
    }
    return person
      ? `${person} 你好，想跟进一下「${cleanItem}」的进度，方便时回复我就好，谢谢！`
      : `你好，想跟进一下「${cleanItem}」的进度，方便时回复我就好，谢谢！`;
  }

  if (lang === 'de') {
    if (style === 'casual') {
      return person
        ? `Hey ${person}, kurzer Ping zu „${cleanItem}“ – gibt’s da schon ein Update? Kein Stress!`
        : `Kurzer Ping zu „${cleanItem}“ – gibt’s da schon ein Update? Kein Stress!`;
    }
    if (style === 'formal') {
      return person
        ? `Guten Tag ${person}, ich wollte mich kurz nach dem aktuellen Stand zu „${cleanItem}“ erkundigen. Über eine kurze Rückmeldung würde ich mich sehr freuen. Vielen Dank im Voraus.`
        : `Guten Tag, ich wollte mich kurz nach dem aktuellen Stand zu „${cleanItem}“ erkundigen. Vielen Dank im Voraus.`;
    }
    return person
      ? `Hallo ${person}, ich wollte kurz wegen „${cleanItem}“ nachfragen. Melde dich gern, sobald es passt – danke!`
      : `Hallo, ich wollte kurz wegen „${cleanItem}“ nachfragen. Melde dich gern, sobald es passt – danke!`;
  }

  if (lang === 'ru') {
    if (style === 'casual') {
      return person
        ? `Привет, ${person}! Как там дела с «${cleanItem}»? Без спешки, напиши, как будет минутка.`
        : `Привет! Как там дела с «${cleanItem}»? Без спешки, напиши, как будет минутка.`;
    }
    if (style === 'formal') {
      return person
        ? `Здравствуйте, ${person}! Подскажите, пожалуйста, есть ли новости по вопросу «${cleanItem}»? Заранее благодарю за ответ.`
        : `Здравствуйте! Подскажите, пожалуйста, есть ли новости по вопросу «${cleanItem}»? Заранее благодарю за ответ.`;
    }
    return person
      ? `Привет, ${person}! Хотел(а) уточнить статус по «${cleanItem}». Отпишись, пожалуйста, как будет удобно — спасибо!`
      : `Привет! Хотел(а) уточнить статус по «${cleanItem}». Отпишись, пожалуйста, как будет удобно — спасибо!`;
  }

  // English default
  if (style === 'casual') {
    return person
      ? `Hey ${person}, quick nudge on "${cleanItem}" — any update when you get a sec?`
      : `Quick nudge on "${cleanItem}" — any update when you get a sec?`;
  }
  if (style === 'formal') {
    return person
      ? `Hello ${person}, I wanted to follow up on "${cleanItem}" and check if there is any update. Thank you very much for your time.`
      : `Hello, I wanted to follow up on "${cleanItem}" and check if there is any update. Thank you very much for your time.`;
  }
  return person
    ? `Hi ${person}, just checking in on "${cleanItem}" when you have a moment. No rush — thanks!`
    : `Hi, just checking in on "${cleanItem}" when you have a moment. No rush — thanks!`;
}

function buildPersonBatchMessage(person, items, locale, tone) {
  if (!items || !items.length) return '';
  if (items.length === 1) {
    return buildFollowUpMessage(items[0], locale, tone, '');
  }
  const lang = SUPPORTED_LOCALES.includes(locale) ? locale : 'en';
  const style = SUPPORTED_TONES.includes(tone) ? tone : 'standard';
  const bullets = items.map(it => `- ${stripMarkdown(it.title)}`).join('\n');

  if (lang === 'ja') {
    const addr = formatJapanesePerson(person, style);
    if (style === 'casual') {
      return `${addr}、まとめて確認ごめん！以下の件、時間あるときに教えてもらえると助かります：\n${bullets}`;
    }
    if (style === 'formal') {
      return `${addr}、お世話になっております。下記の件につきまして、進捗をご確認いただけますでしょうか。\n${bullets}\nお忙しいところ恐縮ですが、よろしくお願いいたします。`;
    }
    return `${addr}、お疲れさまです。以下の件、お手すきの際にご確認いただけますと幸いです：\n${bullets}\nよろしくお願いいたします。`;
  }
  if (lang === 'zh') {
    if (style === 'casual') {
      return `${person}，顺便一起问一下这几件事的进度：\n${bullets}\n方便时回复我就好～`;
    }
    if (style === 'formal') {
      return `${person} 您好，想一并向您确认以下事项的最新进展：\n${bullets}\n如有更新烦请告知，非常感谢。`;
    }
    return `${person} 你好，想一起跟进一下以下几项的进度：\n${bullets}\n方便时回复我就好，谢谢！`;
  }
  if (lang === 'de') {
    if (style === 'casual') {
      return `Hey ${person}, kurzer Sammel-Ping zu diesen Punkten:\n${bullets}\nMelde dich einfach, wenn es passt!`;
    }
    if (style === 'formal') {
      return `Guten Tag ${person}, ich wollte mich kurz nach dem aktuellen Stand zu folgenden Punkten erkundigen:\n${bullets}\nVielen Dank im Voraus für Ihre Rückmeldung.`;
    }
    return `Hallo ${person}, ich wollte kurz wegen dieser Punkte nachfragen:\n${bullets}\nMelde dich gern, sobald es passt – danke!`;
  }
  if (lang === 'ru') {
    if (style === 'casual') {
      return `Привет, ${person}! Заодно уточню по этим пунктам:\n${bullets}\nНапиши, как будет минутка!`;
    }
    if (style === 'formal') {
      return `Здравствуйте, ${person}! Подскажите, пожалуйста, статус по следующим вопросам:\n${bullets}\nЗаранее благодарю за ответ.`;
    }
    return `Привет, ${person}! Хотел(а) уточнить статус по этим пунктам:\n${bullets}\nОтпишись, пожалуйста, как будет удобно — спасибо!`;
  }

  if (style === 'casual') {
    return `Hey ${person}, quick check-in on these items when you get a sec:\n${bullets}`;
  }
  if (style === 'formal') {
    return `Hello ${person}, I wanted to follow up on the following items:\n${bullets}\nThank you very much for your time.`;
  }
  return `Hi ${person}, just checking in on a few items when you have a moment:\n${bullets}\nNo rush — thanks!`;
}

function buildDueSummary(dueItems, locale, today) {
  if (!dueItems.length) return '';
  const t = MESSAGES[locale] || MESSAGES.en;
  const lines = [t.dueSummaryHeader(today)];
  for (const item of dueItems) {
    const who = item.person ? `@${item.person}` : t.unassignedLabel;
    const statusLabel = item.status === 'overdue'
      ? t.badgeOverdue(item.daysOverdue)
      : t.badgeDueToday;
    lines.push(`- ${who}: ${stripMarkdown(item.title)} (${statusLabel}, ${t.badgeWaitingDays(item.daysWaiting)})`);
  }
  return lines.join('\n');
}

function extractLineForTracking(rawText) {
  let cleaned = sanitizeSingleLine(rawText);
  // Strip Markdown list/checkbox/heading/blockquote prefixes
  cleaned = cleaned
    .replace(/^>+\s*/, '')
    .replace(/^#{1,6}\s+/, '')
    .replace(/^(?:[-*+]|\d+[.)])\s+/, '')
    .replace(/^\[[ xX/\-]\]\s+/, '')
    .trim();

  let person = '';
  let title = cleaned;

  const atPrefix = cleaned.match(/^@([^\s—–\-:：][^—–\-:：]{0,40}?)\s*[—–\-:：]\s*(.+)$/);
  const atWord = cleaned.match(/^@(\S+)\s+(.+)$/);
  const atInline = cleaned.match(/(?:^|\s)@([^\s,.;:!?()]+)(?:\s|$)/);

  if (atPrefix) {
    person = sanitizePerson(atPrefix[1]);
    title = atPrefix[2].trim();
  } else if (atWord) {
    person = sanitizePerson(atWord[1]);
    title = atWord[2].trim();
  } else if (atInline) {
    person = sanitizePerson(atInline[1]);
    title = cleaned.replace(atInline[0], ' ').replace(/\s+/g, ' ').trim();
  }

  return { person, title };
}

class WaitingOnModal extends Modal {
  constructor(app, plugin, options = {}) {
    super(app);
    this.plugin = plugin;
    this.activeTab = options.initialTab || 'active'; // 'active' | 'due' | 'resolved'
    this.personFilter = '';
    this.formOpen = Boolean(options.openForm);
    this.editingItem = null;
    this.draft = {
      person: options.prefillPerson || '',
      title: options.prefillTitle || '',
      followUp: options.prefillFollowUp !== undefined
        ? options.prefillFollowUp
        : addDays(getTodayStr(), plugin.settings.defaultFollowUpDays),
      sourceLink: options.prefillSource || '',
    };
    this.undoStack = [];
    this.items = [];
    this.today = getTodayStr();
    this.lastRenderedNoteContent = '';
  }

  async onOpen() {
    this.modalEl.addClass('waiting-on-modal');
    const { t } = this.plugin.getLocaleBundle();
    this.setTitle(t.modalTitle);

    this.keyHandler = evt => {
      const tag = (evt.target && evt.target.tagName) ? evt.target.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (evt.metaKey || evt.ctrlKey || evt.altKey) return;
      if (evt.key.toLowerCase() === 'z' && this.undoStack.length > 0) {
        evt.preventDefault();
        this.performUndo();
      }
    };
    window.addEventListener('keydown', this.keyHandler);

    await this.reloadAndRender();
  }

  onClose() {
    if (this.keyHandler) {
      window.removeEventListener('keydown', this.keyHandler);
      this.keyHandler = null;
    }
    this.contentEl.empty();
  }

  async reloadAndRender() {
    this.today = getTodayStr();
    const { content, items } = await this.plugin.loadItems(this.today);
    this.lastRenderedNoteContent = content;
    this.items = items;

    // Auto-open add form when board is brand new and empty
    if (!this.items.length && !this.editingItem && this.activeTab === 'active') {
      this.formOpen = true;
    }

    this.render();
  }

  getGroupedData() {
    const activeAll = sortActiveItems(this.items.filter(it => !it.done));
    const dueAll = activeAll.filter(it => it.status === 'overdue' || it.status === 'due-today');
    const resolvedAll = sortResolvedItems(this.items.filter(it => it.done));

    const peopleMap = new Map();
    const baseListForPeople = this.activeTab === 'resolved'
      ? resolvedAll
      : (this.activeTab === 'due' ? dueAll : activeAll);

    for (const it of baseListForPeople) {
      if (!it.person) continue;
      peopleMap.set(it.person, (peopleMap.get(it.person) || 0) + 1);
    }

    if (this.personFilter && !peopleMap.has(this.personFilter)) {
      this.personFilter = '';
    }

    let visible = baseListForPeople;
    if (this.personFilter) {
      visible = visible.filter(it => it.person === this.personFilter);
    }

    const allKnownPeople = Array.from(new Set(
      this.items.map(it => it.person).filter(Boolean)
    )).sort((a, b) => a.localeCompare(b));

    return { activeAll, dueAll, resolvedAll, visible, peopleMap, allKnownPeople };
  }

  render() {
    const { locale, t } = this.plugin.getLocaleBundle();
    const { activeAll, dueAll, resolvedAll, visible, peopleMap, allKnownPeople } = this.getGroupedData();
    const { contentEl } = this;
    contentEl.empty();

    const root = contentEl.createDiv({ cls: 'waiting-on' });

    // ── Top Bar ──
    const topbar = root.createDiv({ cls: 'waiting-on-topbar' });
    const topLeft = topbar.createDiv({ cls: 'waiting-on-top-left' });
    topLeft.createSpan({
      cls: 'waiting-on-date',
      text: formatDateHeading(this.today, locale),
    });
    const summaryPill = topLeft.createSpan({
      cls: `waiting-on-summary-pill ${dueAll.length > 0 ? 'is-due' : ''}`,
      text: dueAll.length > 0
        ? t.summaryDue(dueAll.length, activeAll.length)
        : t.summaryAllClear(activeAll.length),
    });
    summaryPill.setAttr('aria-live', 'polite');

    const topRight = topbar.createDiv({ cls: 'waiting-on-top-right' });

    // Tone switcher
    const toneSeg = topRight.createDiv({ cls: 'waiting-on-segment waiting-on-tone-seg' });
    const toneLabels = {
      casual: t.toneCasual,
      standard: t.toneStandard,
      formal: t.toneFormal,
    };
    for (const toneKey of SUPPORTED_TONES) {
      const btn = toneSeg.createEl('button', {
        type: 'button',
        cls: `waiting-on-seg-btn ${this.plugin.settings.messageTone === toneKey ? 'is-active' : ''}`,
        text: toneLabels[toneKey],
      });
      btn.addEventListener('click', async () => {
        if (this.plugin.settings.messageTone === toneKey) return;
        this.plugin.settings.messageTone = toneKey;
        await this.plugin.saveSettings();
        this.render();
      });
    }

    // Add toggle button
    const addBtn = topRight.createEl('button', {
      type: 'button',
      cls: `waiting-on-add-toggle ${this.formOpen && !this.editingItem ? 'is-active' : ''}`,
    });
    const addIcon = addBtn.createSpan({ cls: 'waiting-on-btn-icon' });
    renderIcon(addIcon, this.formOpen && !this.editingItem ? 'minus' : 'plus');
    addBtn.createSpan({ text: t.btnAddToggle });
    addBtn.addEventListener('click', () => {
      if (this.editingItem) {
        this.editingItem = null;
        this.resetDraft();
        this.formOpen = true;
      } else {
        this.formOpen = !this.formOpen;
        if (this.formOpen) this.resetDraft();
      }
      this.render();
    });

    // Open note button
    const openNoteBtn = topRight.createEl('button', {
      type: 'button',
      cls: 'waiting-on-icon-btn',
      attr: { 'aria-label': t.btnOpenNoteTitle, title: t.btnOpenNoteTitle },
    });
    renderIcon(openNoteBtn, 'file-text');
    openNoteBtn.addEventListener('click', async () => {
      await this.plugin.openWaitingNote();
      this.close();
    });

    // Settings button
    const settingsBtn = topRight.createEl('button', {
      type: 'button',
      cls: 'waiting-on-icon-btn',
      attr: { 'aria-label': t.btnSettingsTitle, title: t.btnSettingsTitle },
    });
    renderIcon(settingsBtn, 'settings');
    settingsBtn.addEventListener('click', () => {
      this.close();
      if (this.app.setting && typeof this.app.setting.open === 'function') {
        this.app.setting.open();
        this.app.setting.openTabById(this.plugin.manifest.id);
      }
    });

    // ── Quick Add / Edit Form ──
    if (this.formOpen) {
      this.renderForm(root, t, allKnownPeople);
    }

    // ── Tabs & Undo Row ──
    const tabsRow = root.createDiv({ cls: 'waiting-on-tabs-row' });
    const tabSeg = tabsRow.createDiv({ cls: 'waiting-on-segment' });
    const tabs = [
      { key: 'active', label: t.tabActive(activeAll.length) },
      { key: 'due', label: t.tabDue(dueAll.length) },
      { key: 'resolved', label: t.tabResolved(resolvedAll.length) },
    ];
    for (const tab of tabs) {
      const btn = tabSeg.createEl('button', {
        type: 'button',
        cls: `waiting-on-seg-btn ${this.activeTab === tab.key ? 'is-active' : ''}`,
        text: tab.label,
      });
      btn.addEventListener('click', () => {
        this.activeTab = tab.key;
        this.personFilter = '';
        this.render();
      });
    }

    if (this.undoStack.length > 0) {
      const undoBtn = tabsRow.createEl('button', {
        type: 'button',
        cls: 'waiting-on-undo-btn',
      });
      const uIcon = undoBtn.createSpan({ cls: 'waiting-on-btn-icon' });
      renderIcon(uIcon, 'undo-2');
      undoBtn.createSpan({ text: t.btnUndo });
      undoBtn.addEventListener('click', () => this.performUndo());
    }

    // ── Person Filter Chips + Batch Copy ──
    if (peopleMap.size > 0) {
      const peopleBar = root.createDiv({ cls: 'waiting-on-people-bar' });
      const chipsWrap = peopleBar.createDiv({ cls: 'waiting-on-people-chips' });

      const allChip = chipsWrap.createEl('button', {
        type: 'button',
        cls: `waiting-on-chip ${!this.personFilter ? 'is-active' : ''}`,
        text: t.filterAllPeople,
      });
      allChip.addEventListener('click', () => {
        this.personFilter = '';
        this.render();
      });

      const sortedPeople = Array.from(peopleMap.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      for (const [person, count] of sortedPeople) {
        const chip = chipsWrap.createEl('button', {
          type: 'button',
          cls: `waiting-on-chip ${this.personFilter === person ? 'is-active' : ''}`,
          text: `@${person} (${count})`,
        });
        chip.addEventListener('click', () => {
          this.personFilter = this.personFilter === person ? '' : person;
          this.render();
        });
      }

      if (this.personFilter && this.activeTab !== 'resolved' && visible.length > 0) {
        const batchBtn = peopleBar.createEl('button', {
          type: 'button',
          cls: 'waiting-on-batch-btn',
        });
        const bIcon = batchBtn.createSpan({ cls: 'waiting-on-btn-icon' });
        renderIcon(bIcon, 'copy');
        batchBtn.createSpan({ text: t.btnCopyPersonAll(this.personFilter, visible.length) });
        batchBtn.addEventListener('click', async () => {
          const msg = buildPersonBatchMessage(
            this.personFilter,
            visible,
            locale,
            this.plugin.settings.messageTone
          );
          const ok = await this.plugin.copyText(msg);
          if (ok) {
            new Notice(t.noticeCopiedBatch(this.personFilter, visible.length));
          }
        });
      }
    }

    // ── Cards / Empty State ──
    const listWrap = root.createDiv({ cls: 'waiting-on-list' });
    if (!visible.length) {
      this.renderEmptyState(listWrap, t, activeAll.length);
      return;
    }

    for (const item of visible) {
      this.renderCard(listWrap, item, locale, t);
    }
  }

  resetDraft() {
    this.draft = {
      person: '',
      title: '',
      followUp: addDays(this.today, this.plugin.settings.defaultFollowUpDays),
      sourceLink: '',
    };
  }

  renderForm(root, t, allKnownPeople) {
    const form = root.createEl('form', { cls: 'waiting-on-form' });

    const head = form.createDiv({ cls: 'waiting-on-form-head' });
    head.createSpan({
      cls: 'waiting-on-form-title',
      text: this.editingItem ? t.formHeadingEdit : t.formHeadingAdd,
    });

    const rowMain = form.createDiv({ cls: 'waiting-on-form-grid' });

    // Who input + datalist
    const whoField = rowMain.createDiv({ cls: 'waiting-on-field waiting-on-field-who' });
    whoField.createEl('label', { text: t.labelWho });
    const whoInput = whoField.createEl('input', {
      type: 'text',
      value: this.draft.person,
      attr: {
        placeholder: t.placeholderWho,
        list: 'waiting-on-people-list',
      },
    });
    if (allKnownPeople.length) {
      const dl = whoField.createEl('datalist', { attr: { id: 'waiting-on-people-list' } });
      for (const p of allKnownPeople) {
        dl.createEl('option', { attr: { value: p } });
      }
    }
    whoInput.addEventListener('input', () => {
      this.draft.person = whoInput.value;
    });

    // What input
    const whatField = rowMain.createDiv({ cls: 'waiting-on-field waiting-on-field-what' });
    whatField.createEl('label', { text: t.labelWhat });
    const whatInput = whatField.createEl('input', {
      type: 'text',
      value: this.draft.title,
      attr: { placeholder: t.placeholderWhat },
    });
    whatInput.addEventListener('input', () => {
      this.draft.title = whatInput.value;
    });

    // Follow-up date + presets + submit
    const rowBottom = form.createDiv({ cls: 'waiting-on-form-bottom' });
    const dateGroup = rowBottom.createDiv({ cls: 'waiting-on-date-group' });
    dateGroup.createEl('label', { text: t.labelFollowUp });

    const dateControls = dateGroup.createDiv({ cls: 'waiting-on-date-controls' });
    const dateInput = dateControls.createEl('input', {
      type: 'date',
      value: this.draft.followUp,
    });
    dateInput.addEventListener('input', () => {
      this.draft.followUp = dateInput.value;
    });

    for (const d of [2, 3, 7]) {
      const pBtn = dateControls.createEl('button', {
        type: 'button',
        cls: 'waiting-on-preset-btn',
        text: t.presetDays(d),
      });
      pBtn.addEventListener('click', () => {
        const nextDate = addDays(this.today, d);
        this.draft.followUp = nextDate;
        dateInput.value = nextDate;
      });
    }
    const noneBtn = dateControls.createEl('button', {
      type: 'button',
      cls: 'waiting-on-preset-btn',
      text: t.presetNone,
    });
    noneBtn.addEventListener('click', () => {
      this.draft.followUp = '';
      dateInput.value = '';
    });

    // Optional source note badge
    if (this.draft.sourceLink) {
      const srcWrap = form.createDiv({ cls: 'waiting-on-source-preview' });
      const sIcon = srcWrap.createSpan({ cls: 'waiting-on-btn-icon' });
      renderIcon(sIcon, 'link');
      srcWrap.createSpan({ text: `${t.labelSource}: ${this.draft.sourceLink}` });
      const clearBtn = srcWrap.createEl('button', {
        type: 'button',
        cls: 'waiting-on-link-clear',
        text: t.btnClearSource,
      });
      clearBtn.addEventListener('click', () => {
        this.draft.sourceLink = '';
        this.render();
      });
    }

    const actions = rowBottom.createDiv({ cls: 'waiting-on-form-actions' });
    const cancelBtn = actions.createEl('button', {
      type: 'button',
      cls: 'waiting-on-btn-ghost',
      text: t.btnCancel,
    });
    cancelBtn.addEventListener('click', () => {
      this.editingItem = null;
      this.formOpen = false;
      this.render();
    });

    actions.createEl('button', {
      type: 'submit',
      cls: 'mod-cta waiting-on-btn-submit',
      text: this.editingItem ? t.btnSubmitSave : t.btnSubmitAdd,
    });

    form.addEventListener('submit', async evt => {
      evt.preventDefault();
      const title = sanitizeSingleLine(this.draft.title);
      if (!title) {
        new Notice(t.noticeRequiredWhat);
        whatInput.focus();
        return;
      }
      const person = sanitizePerson(this.draft.person);
      const followUp = parseDateParts(this.draft.followUp) ? this.draft.followUp : '';
      const sourceLink = sanitizeSingleLine(this.draft.sourceLink);

      if (this.editingItem) {
        const updated = {
          ...this.editingItem,
          person,
          title,
          followUp,
          sourceLink,
        };
        const ok = await this.runTrackedMutation(
          () => this.plugin.updateItem(this.editingItem, updated),
          t.noticeSaved
        );
        if (ok) {
          this.editingItem = null;
          this.formOpen = false;
          await this.reloadAndRender();
        }
      } else {
        const newItem = {
          done: false,
          person,
          title,
          since: this.today,
          followUp,
          nudged: 0,
          lastNudge: '',
          resolved: '',
          sourceLink,
        };
        const ok = await this.runTrackedMutation(
          () => this.plugin.addItem(newItem),
          t.noticeAdded
        );
        if (ok) {
          this.resetDraft();
          this.formOpen = false;
          this.activeTab = 'active';
          await this.reloadAndRender();
        }
      }
    });

    window.setTimeout(() => {
      if (!this.draft.person) whoInput.focus();
      else whatInput.focus();
    }, 0);
  }

  renderCard(container, item, locale, t) {
    const card = container.createDiv({
      cls: `waiting-on-card is-${item.status}`,
    });

    // ── Header row ──
    const cardHead = card.createDiv({ cls: 'waiting-on-card-head' });
    const badges = cardHead.createDiv({ cls: 'waiting-on-card-badges' });

    badges.createSpan({
      cls: `waiting-on-person-badge ${item.person ? '' : 'is-unassigned'}`,
      text: item.person ? `@${item.person}` : t.unassignedLabel,
    });

    if (!item.done) {
      let urgencyText = t.badgeNoDate;
      if (item.status === 'overdue') urgencyText = t.badgeOverdue(item.daysOverdue);
      else if (item.status === 'due-today') urgencyText = t.badgeDueToday;
      else if (item.status === 'upcoming') urgencyText = t.badgeUpcoming(item.daysUntil);

      badges.createSpan({
        cls: `waiting-on-status-badge is-${item.status}`,
        text: urgencyText,
      });

      badges.createSpan({
        cls: 'waiting-on-meta-pill',
        text: t.badgeWaitingDays(item.daysWaiting),
      });

      if (item.nudged > 0) {
        badges.createSpan({
          cls: 'waiting-on-meta-pill is-nudge',
          text: t.badgeNudged(item.nudged),
        });
      }
    } else {
      badges.createSpan({
        cls: 'waiting-on-meta-pill',
        text: t.badgeResolved(item.resolved || this.today, item.daysWaiting),
      });
    }

    const headTools = cardHead.createDiv({ cls: 'waiting-on-card-tools' });
    if (!item.done) {
      const editBtn = headTools.createEl('button', {
        type: 'button',
        cls: 'waiting-on-mini-icon-btn',
        attr: { 'aria-label': t.btnEditTitle, title: t.btnEditTitle },
      });
      renderIcon(editBtn, 'pencil');
      editBtn.addEventListener('click', () => {
        this.editingItem = item;
        this.draft = {
          person: item.person || '',
          title: item.title || '',
          followUp: item.followUp || '',
          sourceLink: item.sourceLink || '',
        };
        this.formOpen = true;
        this.render();
      });
    }

    const delBtn = headTools.createEl('button', {
      type: 'button',
      cls: 'waiting-on-mini-icon-btn is-danger',
      attr: { 'aria-label': t.btnDeleteTitle, title: t.btnDeleteTitle },
    });
    renderIcon(delBtn, 'trash-2');
    delBtn.addEventListener('click', async () => {
      const ok = await this.runTrackedMutation(
        () => this.plugin.deleteItem(item),
        t.noticeDeleted
      );
      if (ok) await this.reloadAndRender();
    });

    // ── Body row ──
    const bodyEl = card.createDiv({ cls: 'waiting-on-card-body' });
    const titleEl = bodyEl.createDiv({ cls: 'waiting-on-card-title' });
    renderInlineMarkdown(titleEl, item.title, target => {
      this.app.workspace.openLinkText(target, this.plugin.getNotePath(), false);
      this.close();
    });

    if (item.sourceLink) {
      const srcBtn = bodyEl.createEl('button', {
        type: 'button',
        cls: 'waiting-on-source-chip',
      });
      const sIcon = srcBtn.createSpan({ cls: 'waiting-on-btn-icon' });
      renderIcon(sIcon, 'arrow-up-right');
      srcBtn.createSpan({ text: item.sourceLink.split('/').pop() });
      srcBtn.addEventListener('click', () => {
        this.app.workspace.openLinkText(item.sourceLink, this.plugin.getNotePath(), false);
        this.close();
      });
    }

    // ── Actions row ──
    const actionsEl = card.createDiv({ cls: 'waiting-on-card-actions' });
    const snoozeDays = this.plugin.settings.nudgeSnoozeDays;

    if (!item.done) {
      // 1. Copy follow-up
      const copyBtn = actionsEl.createEl('button', {
        type: 'button',
        cls: 'waiting-on-action-btn is-copy',
      });
      const cIcon = copyBtn.createSpan({ cls: 'waiting-on-btn-icon' });
      renderIcon(cIcon, 'copy');
      copyBtn.createSpan({ text: t.btnCopyFollowUp });
      copyBtn.addEventListener('click', async () => {
        const msg = buildFollowUpMessage(
          item,
          locale,
          this.plugin.settings.messageTone,
          this.plugin.settings.customTemplate
        );
        const ok = await this.plugin.copyText(msg);
        if (ok) {
          new Notice(`${t.noticeCopied}\n“${msg}”`, 5000);
        }
      });

      // 2. Nudged (+Nd)
      const nudgeBtn = actionsEl.createEl('button', {
        type: 'button',
        cls: 'waiting-on-action-btn is-nudge',
      });
      const nIcon = nudgeBtn.createSpan({ cls: 'waiting-on-btn-icon' });
      renderIcon(nIcon, 'bell-ring');
      nudgeBtn.createSpan({ text: t.btnNudged(snoozeDays) });
      nudgeBtn.addEventListener('click', async () => {
        const updated = {
          ...item,
          nudged: (item.nudged || 0) + 1,
          lastNudge: this.today,
          followUp: addDays(this.today, snoozeDays),
        };
        const ok = await this.runTrackedMutation(
          () => this.plugin.updateItem(item, updated),
          t.noticeNudged(snoozeDays)
        );
        if (ok) await this.reloadAndRender();
      });

      // 3. Snooze (+Nd)
      const snoozeBtn = actionsEl.createEl('button', {
        type: 'button',
        cls: 'waiting-on-action-btn is-snooze',
      });
      const snIcon = snoozeBtn.createSpan({ cls: 'waiting-on-btn-icon' });
      renderIcon(snIcon, 'clock');
      snoozeBtn.createSpan({ text: t.btnSnooze(snoozeDays) });
      snoozeBtn.addEventListener('click', async () => {
        const baseDay = item.followUp && diffDays(this.today, item.followUp) > 0
          ? item.followUp
          : this.today;
        const updated = {
          ...item,
          followUp: addDays(baseDay, snoozeDays),
        };
        const ok = await this.runTrackedMutation(
          () => this.plugin.updateItem(item, updated),
          t.noticeSnoozed(snoozeDays)
        );
        if (ok) await this.reloadAndRender();
      });

      // 4. Received
      const doneBtn = actionsEl.createEl('button', {
        type: 'button',
        cls: 'waiting-on-action-btn is-done',
      });
      const dIcon = doneBtn.createSpan({ cls: 'waiting-on-btn-icon' });
      renderIcon(dIcon, 'check');
      doneBtn.createSpan({ text: t.btnReceived });
      doneBtn.addEventListener('click', async () => {
        const ok = await this.runTrackedMutation(
          () => this.plugin.markResolved(item, this.today),
          t.noticeResolved
        );
        if (ok) await this.reloadAndRender();
      });
    } else {
      const reopenBtn = actionsEl.createEl('button', {
        type: 'button',
        cls: 'waiting-on-action-btn is-snooze',
      });
      const rIcon = reopenBtn.createSpan({ cls: 'waiting-on-btn-icon' });
      renderIcon(rIcon, 'rotate-ccw');
      reopenBtn.createSpan({ text: t.btnReopen });
      reopenBtn.addEventListener('click', async () => {
        const ok = await this.runTrackedMutation(
          () => this.plugin.reopenItem(item, addDays(this.today, this.plugin.settings.defaultFollowUpDays)),
          t.noticeReopened
        );
        if (ok) await this.reloadAndRender();
      });
    }
  }

  renderEmptyState(container, t, activeCount) {
    const empty = container.createDiv({ cls: 'waiting-on-empty' });
    const iconWrap = empty.createDiv({ cls: 'waiting-on-empty-icon' });
    renderIcon(iconWrap, this.activeTab === 'due' ? 'check-circle-2' : 'hourglass');

    if (this.activeTab === 'due') {
      empty.createDiv({ cls: 'waiting-on-empty-title', text: t.emptyDueTitle });
      empty.createDiv({ cls: 'waiting-on-empty-desc', text: t.emptyDueDesc });
      if (activeCount > 0) {
        const btn = empty.createEl('button', {
          type: 'button',
          cls: 'waiting-on-btn-ghost',
          text: t.btnShowActive,
        });
        btn.addEventListener('click', () => {
          this.activeTab = 'active';
          this.personFilter = '';
          this.render();
        });
      }
    } else if (this.activeTab === 'resolved') {
      empty.createDiv({ cls: 'waiting-on-empty-title', text: t.emptyResolvedTitle });
      empty.createDiv({ cls: 'waiting-on-empty-desc', text: t.emptyResolvedDesc });
    } else {
      empty.createDiv({ cls: 'waiting-on-empty-title', text: t.emptyActiveTitle });
      empty.createDiv({ cls: 'waiting-on-empty-desc', text: t.emptyActiveDesc });
      if (!this.formOpen) {
        const btn = empty.createEl('button', {
          type: 'button',
          cls: 'mod-cta',
          text: t.btnAddFirst,
        });
        btn.addEventListener('click', () => {
          this.resetDraft();
          this.formOpen = true;
          this.render();
        });
      }
    }
  }

  async runTrackedMutation(fn, successNotice) {
    const { t } = this.plugin.getLocaleBundle();
    const res = await fn();
    if (!res || !res.ok) {
      new Notice(t.noticeConflict);
      await this.reloadAndRender();
      return false;
    }
    this.undoStack.push({
      previousContent: res.previousContent,
      expectedContent: res.nextContent,
      existedBefore: res.existedBefore,
    });
    if (this.undoStack.length > 20) this.undoStack.shift();
    if (successNotice) new Notice(successNotice);
    return true;
  }

  async performUndo() {
    const { t } = this.plugin.getLocaleBundle();
    const entry = this.undoStack.pop();
    if (!entry) return;
    const ok = await this.plugin.restoreSnapshot(entry);
    if (ok) {
      new Notice(t.noticeUndoOk);
    } else {
      new Notice(t.noticeUndoFail);
    }
    await this.reloadAndRender();
  }
}

class WaitingOnSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    const { t } = this.plugin.getLocaleBundle();
    containerEl.empty();

    new Setting(containerEl).setName(t.settingsStorageHeading).setHeading();

    new Setting(containerEl)
      .setName(t.settingsLanguageName)
      .setDesc(t.settingsLanguageDesc)
      .addDropdown(dd => dd
        .addOption('auto', t.settingsLanguageAuto)
        .addOption('en', t.settingsLanguageEn)
        .addOption('zh', t.settingsLanguageZh)
        .addOption('de', t.settingsLanguageDe)
        .addOption('ru', t.settingsLanguageRu)
        .addOption('ja', t.settingsLanguageJa)
        .setValue(this.plugin.settings.language)
        .onChange(async value => {
          this.plugin.settings.language = value;
          await this.plugin.saveSettings();
          this.plugin.refreshStatusBar();
          this.display();
        }));

    new Setting(containerEl)
      .setName(t.settingsNotePathName)
      .setDesc(t.settingsNotePathDesc)
      .addText(text => text
        .setPlaceholder(DEFAULT_SETTINGS.notePath)
        .setValue(this.plugin.settings.notePath)
        .onChange(async value => {
          this.plugin.settings.notePath = value.trim() || DEFAULT_SETTINGS.notePath;
          await this.plugin.saveSettings();
          this.plugin.refreshStatusBar();
        }));

    new Setting(containerEl)
      .setName(t.settingsStatusBarName)
      .setDesc(t.settingsStatusBarDesc)
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.showStatusBar)
        .onChange(async value => {
          this.plugin.settings.showStatusBar = value;
          await this.plugin.saveSettings();
          this.plugin.refreshStatusBar();
        }));

    new Setting(containerEl).setName(t.settingsDefaultsHeading).setHeading();

    new Setting(containerEl)
      .setName(t.settingsFollowUpDaysName)
      .setDesc(t.settingsFollowUpDaysDesc)
      .addText(text => text
        .setPlaceholder('3')
        .setValue(String(this.plugin.settings.defaultFollowUpDays))
        .onChange(async value => {
          this.plugin.settings.defaultFollowUpDays = clampInt(
            value,
            1,
            30,
            DEFAULT_SETTINGS.defaultFollowUpDays
          );
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName(t.settingsSnoozeDaysName)
      .setDesc(t.settingsSnoozeDaysDesc)
      .addText(text => text
        .setPlaceholder('3')
        .setValue(String(this.plugin.settings.nudgeSnoozeDays))
        .onChange(async value => {
          this.plugin.settings.nudgeSnoozeDays = clampInt(
            value,
            1,
            30,
            DEFAULT_SETTINGS.nudgeSnoozeDays
          );
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName(t.settingsToneName)
      .setDesc(t.settingsToneDesc)
      .addDropdown(dd => dd
        .addOption('casual', t.toneCasual)
        .addOption('standard', t.toneStandard)
        .addOption('formal', t.toneFormal)
        .setValue(this.plugin.settings.messageTone)
        .onChange(async value => {
          this.plugin.settings.messageTone = SUPPORTED_TONES.includes(value) ? value : 'standard';
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName(t.settingsCustomTemplateName)
      .setDesc(t.settingsCustomTemplateDesc)
      .addTextArea(area => {
        area
          .setPlaceholder(t.settingsCustomTemplatePlaceholder)
          .setValue(this.plugin.settings.customTemplate)
          .onChange(async value => {
            this.plugin.settings.customTemplate = value;
            await this.plugin.saveSettings();
          });
        area.inputEl.rows = 3;
      });

    const fundingUrl = this.plugin.getPrimaryFundingUrl();
    if (fundingUrl) {
      new Setting(containerEl).setName(t.settingsSupportHeading).setHeading();
      new Setting(containerEl)
        .setName(t.settingsSupportName)
        .setDesc(t.settingsSupportDesc)
        .addButton(btn => btn
          .setButtonText(t.settingsSupportBtn)
          .onClick(() => {
            window.open(fundingUrl, '_blank', 'noopener,noreferrer');
          }));
    }
  }
}

class WaitingOnPlugin extends Plugin {
  async onload() {
    await this.loadSettings();
    const { t } = this.getLocaleBundle();

    this.addRibbonIcon('hourglass', t.ribbonTitle, () => {
      this.openBoard();
    });

    this.addCommand({
      id: 'open-board',
      name: t.cmdOpenBoard,
      callback: () => this.openBoard(),
    });

    this.addCommand({
      id: 'add-item',
      name: t.cmdAddItem,
      callback: () => this.openBoard({ openForm: true }),
    });

    this.addCommand({
      id: 'track-current-line',
      name: t.cmdTrackLine,
      editorCallback: (editor, view) => {
        const selected = editor.getSelection();
        const raw = selected && selected.trim()
          ? selected.split(/\r?\n/)[0]
          : editor.getLine(editor.getCursor().line);
        const extracted = extractLineForTracking(raw);
        const sourceName = view && view.file ? view.file.basename : '';
        this.openBoard({
          openForm: true,
          prefillPerson: extracted.person,
          prefillTitle: extracted.title,
          prefillSource: sourceName,
        });
      },
    });

    this.addCommand({
      id: 'copy-due-summary',
      name: t.cmdCopyDue,
      callback: () => this.copyDueSummaryCommand(),
    });

    this.addSettingTab(new WaitingOnSettingTab(this.app, this));

    // Desktop status bar indicator (never touches mobile)
    this.statusBarEl = null;
    if (!Platform || !Platform.isMobile) {
      if (typeof this.addStatusBarItem === 'function') {
        this.statusBarEl = this.addStatusBarItem();
        this.statusBarEl.addClass('waiting-on-status-bar');
        this.statusBarEl.addEventListener('click', () => this.openBoard());
      }
    }

    const onVaultChange = file => {
      if (file && file.path === this.getNotePath()) {
        this.refreshStatusBar();
      }
    };
    this.registerEvent(this.app.vault.on('modify', onVaultChange));
    this.registerEvent(this.app.vault.on('create', onVaultChange));
    this.registerEvent(this.app.vault.on('delete', onVaultChange));
    this.registerEvent(this.app.vault.on('rename', (file, oldPath) => {
      const target = this.getNotePath();
      if ((file && file.path === target) || oldPath === target) {
        this.refreshStatusBar();
      }
    }));

    this.app.workspace.onLayoutReady(() => {
      this.refreshStatusBar();
    });
  }

  getLocaleBundle() {
    const locale = resolveLocale(this.settings && this.settings.language);
    return { locale, t: MESSAGES[locale] || MESSAGES.en };
  }

  getNotePath() {
    return normalizeNotePath(this.settings.notePath, DEFAULT_SETTINGS.notePath);
  }

  getPrimaryFundingUrl() {
    const raw = this.manifest && this.manifest.fundingUrl;
    if (typeof raw === 'string' && raw.trim()) return raw.trim();
    if (raw && typeof raw === 'object') {
      const first = Object.values(raw).find(v => typeof v === 'string' && v.trim());
      if (first) return first.trim();
    }
    return '';
  }

  async loadSettings() {
    const loaded = await this.loadData();
    this.settings = Object.assign({}, DEFAULT_SETTINGS, loaded || {});
    this.settings.defaultFollowUpDays = clampInt(
      this.settings.defaultFollowUpDays,
      1,
      30,
      DEFAULT_SETTINGS.defaultFollowUpDays
    );
    this.settings.nudgeSnoozeDays = clampInt(
      this.settings.nudgeSnoozeDays,
      1,
      30,
      DEFAULT_SETTINGS.nudgeSnoozeDays
    );
    if (!SUPPORTED_TONES.includes(this.settings.messageTone)) {
      this.settings.messageTone = DEFAULT_SETTINGS.messageTone;
    }
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  openBoard(options = {}) {
    new WaitingOnModal(this.app, this, options).open();
  }

  async copyText(text) {
    const { t } = this.getLocaleBundle();
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // fall through
    }
    new Notice(t.noticeClipboardFail);
    return false;
  }

  async copyDueSummaryCommand() {
    const { locale, t } = this.getLocaleBundle();
    const today = getTodayStr();
    const { items } = await this.loadItems(today);
    const due = sortActiveItems(items.filter(it => !it.done && (it.status === 'overdue' || it.status === 'due-today')));
    if (!due.length) {
      new Notice(t.noticeNoDueToCopy);
      return;
    }
    const text = buildDueSummary(due, locale, today);
    const ok = await this.copyText(text);
    if (ok) {
      new Notice(t.noticeCopiedSummary(due.length));
    }
  }

  async refreshStatusBar() {
    if (!this.statusBarEl) return;
    if (!this.settings.showStatusBar) {
      this.statusBarEl.empty();
      this.statusBarEl.removeClass('is-visible', 'is-due');
      return;
    }
    try {
      const today = getTodayStr();
      const { items } = await this.loadItems(today);
      const active = items.filter(it => !it.done);
      const due = active.filter(it => it.status === 'overdue' || it.status === 'due-today');
      const { t } = this.getLocaleBundle();

      this.statusBarEl.empty();
      if (!active.length) {
        this.statusBarEl.removeClass('is-visible', 'is-due');
        return;
      }
      this.statusBarEl.addClass('is-visible');
      this.statusBarEl.toggleClass('is-due', due.length > 0);
      const iconSpan = this.statusBarEl.createSpan({ cls: 'waiting-on-sb-icon' });
      renderIcon(iconSpan, 'hourglass');
      this.statusBarEl.createSpan({
        text: due.length > 0 ? t.statusBarDue(due.length) : t.statusBarActive(active.length),
      });
    } catch {
      // ignore status bar update errors
    }
  }

  getNoteFile() {
    const filePath = this.getNotePath();
    const abstract = this.app.vault.getFileByPath
      ? this.app.vault.getFileByPath(filePath)
      : this.app.vault.getAbstractFileByPath(filePath);
    return abstract instanceof TFile ? abstract : null;
  }

  async loadItems(today = getTodayStr()) {
    const file = this.getNoteFile();
    if (!file) {
      return { content: '', items: [] };
    }
    const content = await this.app.vault.read(file);
    const parsed = parseWaitingMarkdown(content, today).map(it => computeItemMeta(it, today));
    return { content, items: parsed };
  }

  async ensureParentFolders(filePath) {
    const { vault } = this.app;
    const segments = normalizePath(filePath).split('/').slice(0, -1);
    let current = '';
    for (const seg of segments) {
      current = current ? `${current}/${seg}` : seg;
      const exists = vault.getFolderByPath
        ? vault.getFolderByPath(current)
        : vault.getAbstractFileByPath(current);
      if (exists) continue;
      try {
        await vault.createFolder(current);
      } catch (error) {
        const recheck = vault.getFolderByPath
          ? vault.getFolderByPath(current)
          : vault.getAbstractFileByPath(current);
        if (!recheck) throw error;
      }
    }
  }

  async openWaitingNote() {
    const filePath = this.getNotePath();
    let file = this.getNoteFile();
    if (!file) {
      await this.ensureParentFolders(filePath);
      file = await this.app.vault.create(filePath, createInitialMarkdown(''));
    }
    const leaf = this.app.workspace.getLeaf(false);
    await leaf.openFile(file);
  }

  async addItem(newItem) {
    const filePath = this.getNotePath();
    const line = serializeWaitingItem(newItem);
    const file = this.getNoteFile();

    if (!file) {
      await this.ensureParentFolders(filePath);
      const nextContent = createInitialMarkdown(line);
      await this.app.vault.create(filePath, nextContent);
      this.refreshStatusBar();
      return { ok: true, existedBefore: false, previousContent: '', nextContent };
    }

    let previousContent = '';
    let nextContent = '';
    await this.app.vault.process(file, content => {
      previousContent = content;
      nextContent = insertLineUnderHeading(content, 'Active', line);
      return nextContent;
    });
    this.refreshStatusBar();
    return { ok: true, existedBefore: true, previousContent, nextContent };
  }

  async updateItem(oldItem, updatedItem) {
    const file = this.getNoteFile();
    if (!file) return { ok: false };
    const nextLine = serializeWaitingItem(updatedItem);
    let ok = false;
    let previousContent = '';
    let nextContent = '';

    await this.app.vault.process(file, content => {
      previousContent = content;
      const mutated = replaceLineInMarkdown(content, oldItem.rawLine, oldItem.lineIndex, nextLine);
      if (mutated == null) return content;
      ok = true;
      nextContent = mutated;
      return mutated;
    });
    if (ok) this.refreshStatusBar();
    return { ok, existedBefore: true, previousContent, nextContent };
  }

  async markResolved(item, today) {
    const file = this.getNoteFile();
    if (!file) return { ok: false };
    const resolvedItem = {
      ...item,
      done: true,
      resolved: today,
    };
    const nextLine = serializeWaitingItem(resolvedItem);
    let ok = false;
    let previousContent = '';
    let nextContent = '';

    await this.app.vault.process(file, content => {
      previousContent = content;
      const mutated = moveLineToHeading(content, item.rawLine, item.lineIndex, 'Resolved', nextLine);
      if (mutated == null) return content;
      ok = true;
      nextContent = mutated;
      return mutated;
    });
    if (ok) this.refreshStatusBar();
    return { ok, existedBefore: true, previousContent, nextContent };
  }

  async reopenItem(item, nextFollowUp) {
    const file = this.getNoteFile();
    if (!file) return { ok: false };
    const reopened = {
      ...item,
      done: false,
      resolved: '',
      followUp: nextFollowUp || item.followUp || '',
    };
    const nextLine = serializeWaitingItem(reopened);
    let ok = false;
    let previousContent = '';
    let nextContent = '';

    await this.app.vault.process(file, content => {
      previousContent = content;
      const mutated = moveLineToHeading(content, item.rawLine, item.lineIndex, 'Active', nextLine);
      if (mutated == null) return content;
      ok = true;
      nextContent = mutated;
      return mutated;
    });
    if (ok) this.refreshStatusBar();
    return { ok, existedBefore: true, previousContent, nextContent };
  }

  async deleteItem(item) {
    const file = this.getNoteFile();
    if (!file) return { ok: false };
    let ok = false;
    let previousContent = '';
    let nextContent = '';

    await this.app.vault.process(file, content => {
      previousContent = content;
      const mutated = removeLineFromMarkdown(content, item.rawLine, item.lineIndex);
      if (mutated == null) return content;
      ok = true;
      nextContent = mutated;
      return mutated;
    });
    if (ok) this.refreshStatusBar();
    return { ok, existedBefore: true, previousContent, nextContent };
  }

  async restoreSnapshot(entry) {
    const file = this.getNoteFile();
    if (!file) return false;
    let ok = false;
    await this.app.vault.process(file, content => {
      if (content !== entry.expectedContent) return content;
      ok = true;
      return entry.previousContent;
    });
    if (ok) this.refreshStatusBar();
    return ok;
  }
}

WaitingOnPlugin._internal = {
  DEFAULT_SETTINGS,
  MESSAGES,
  SUPPORTED_LOCALES,
  SUPPORTED_TONES,
  addDays,
  diffDays,
  parseWaitingLine,
  parseWaitingMarkdown,
  serializeWaitingItem,
  computeItemMeta,
  sortActiveItems,
  sortResolvedItems,
  createInitialMarkdown,
  insertLineUnderHeading,
  replaceLineInMarkdown,
  removeLineFromMarkdown,
  moveLineToHeading,
  buildFollowUpMessage,
  buildPersonBatchMessage,
  buildDueSummary,
  extractLineForTracking,
  resolveLocale,
  stripMarkdown,
};

module.exports = WaitingOnPlugin;
