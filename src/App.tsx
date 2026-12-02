import React, { createContext, useCallback, useContext, useEffect, useState } from "react"

type SheetTab = "directory" | "schedule"
type BotScreen = "menu" | "balance" | "stoplist" | "shifts" | "sales" | "knowledge" | "endofday" | "guest"
type PushType = "guest" | "shift-open" | "checklist" | null
type Lang = "ru" | "en"

const LANG_KEY = "hostai-lang"

/** CIS (+ nearby Russian-speaking markets): default RU. Elsewhere: EN. */
const CIS_COUNTRIES = new Set([
  "AM", "AZ", "BY", "GE", "KG", "KZ", "MD", "RU", "TJ", "TM", "UA", "UZ",
])

function langFromCountry(code: string | undefined | null): Lang {
  return CIS_COUNTRIES.has(String(code || "").toUpperCase()) ? "ru" : "en"
}

const dict = {
  ru: {
    navAnalytics: "Демо аналитика",
    navDemo: "Демо бот",
    navContact: "Запросить контакт",
    pageTitle: "Host AI — демо Telegram-бота для смены и посетителей",
    heroTitle1: "Один бот для всех ролей.",
    heroTitle2: "Настраивается из таблицы.",
    heroSub:
      "Сотрудники получают в Telegram смены, баланс, стоп-лист и уведомления о посетителях. Руководитель всё ведёт в Google Таблицах — без кода и обучения.",
    sheetsSetup: "Google Таблицы · настройка",
    sheetsConfig: "HostAI · Конфигурация",
    sheetsAccess: "Доступ",
    sheetDirectory: "Справочник",
    sheetSchedule: "График смен",
    sheetDirTitle: "Справочник сотрудников",
    sheetDirHint: "Один сотрудник — одна строка. Уровень, отдел и роль выбираются из списков.",
    colLevel: "Уровень *",
    colDept: "Отдел *",
    colRole: "Должность *",
    colName: "Имя *",
    colWeekday: "Будни, ₸",
    colWeekend: "Выходные, ₸",
    colCode: "Код",
    employee: "Сотрудник",
    scheduleHall: "График смен · Зал",
    sheetsFootnote: "Изменения в листах «Справочник» и «График смен» попадают в бота без кода.",
    botLabel: "Telegram-бот",
    tapHint: "Нажимайте кнопки внутри телефона",
    online: "в сети",
    today: "сегодня",
    now: "сейчас",
    backToMenu: "← В меню",
    menuShort: "← Меню",
    hello: "Привет, Алекс! 👋",
    shiftHelper: "Я помощник по сменам.",
    zone: "Зона",
    roleLabel: "Роль",
    whatNeed: "Что нужно?",
    floor: "Зал",
    waiter: "Официант",
    hostess: "Хостес",
    manager: "Менеджер",
    entrance: "Вход",
    allZones: "Все зоны",
    btnBalance: "💰 Баланс",
    btnStoplist: "🚫 Стоп-лист",
    btnSales: "📊 Продажи",
    btnLoyalty: "🎁 Лояльность",
    btnShifts: "📅 Смены",
    btnKnowledge: "📚 База знаний",
    btnRequest: "📝 Заявка",
    btnClose: "🔚 Закрытие",
    balTitle: "💰 Ваш баланс",
    balToday: "Сегодня",
    balWeek: "Эта неделя",
    balTips: "Чаевые сегодня",
    balShift: "Смена",
    stopTitle: "🚫 Стоп-лист · сегодня",
    stopUpdated: "Обновлено 14:32",
    shiftsTitle: "📅 Ваши смены",
    dayOff: "выходной",
    nextShift: "Следующая смена: завтра 17:00",
    salesTitle: "📊 Продажи · сегодня",
    salesRevenue: "Выручка",
    salesVisitors: "Посетителей",
    salesAvg: "Средний чек",
    salesVsYesterday: "к вчера",
    knowledgeTitle: "📚 База знаний",
    kbWine: "🍷 Винная карта",
    kbOpen: "📋 Чек-лист открытия",
    kbClose: "🔚 Закрытие смены",
    kbLoyalty: "🎁 Правила лояльности",
    kbAllergens: "⚠️ Аллергены",
    endTitle: "🔚 Закрытие смены",
    endCash: "Касса закрыта",
    endTables: "Столы приведены в порядок",
    endSigned: "Чек-лист подписан",
    endHandover: "Пересменка записана",
    visitorAlert: "Стол №4 — постоянный посетитель",
    visitorAlt: "Посетитель",
    regular: "постоянный",
    visitPref: "12-й визит · Dry Martini без украшения",
    bonuses: "💎 4 200 бонусов",
    visitorRecognized: "✓ Посетитель распознан",
    latency: "⚡ 0,8 сек",
    pushExamples: "Примеры пушей",
    pushVisitorTitle: "Посетитель у входа",
    pushVisitorDesc: "Камера узнаёт постоянного посетителя.",
    pushShiftTitle: "Открытие смены",
    pushShiftDesc: "Напоминание за 30 минут до смены.",
    pushChecklistTitle: "Чек-лист не закрыт",
    pushChecklistDesc: "Если закрытие не сдано до 00:30.",
    sendPush: "Отправить пуш",
    toastVisitor: "Стол №4 — постоянный посетитель: James M.",
    toastShift: "Через 30 мин смена. Откройте чек-лист.",
    toastChecklist: "Чек-лист закрытия не сдан. Дедлайн: 00:30",
    levelDirector: "Директор",
    levelManager: "Менеджер",
    levelSenior: "Старший",
    levelStaff: "Сотрудник",
    deptAdmin: "Администрация",
    deptHostess: "Хостес",
    deptFloor: "Зал",
    deptBar: "Бар",
    deptHookah: "Кальянная",
    deptKitchen: "Кухня",
    roleAdmin: "Администратор",
    roleHostess: "Хостес",
    roleWaiter: "Официант",
    roleBartender: "Бармен",
    roleHookah: "Кальян-мастер",
    roleCook: "Повар",
    dayMon: "Пн",
    dayTue: "Вт",
    dayWed: "Ср",
    dayThu: "Чт",
    dayFri: "Пт",
    daySat: "Сб",
    daySun: "Вс",
    shiftMon25: "Пн 25",
    shiftWed27: "Ср 27",
    shiftSat30: "Сб 30",
    stopSalmon: "Тартар из лосося",
    stopBurrata: "Салат буррата",
    stopLamb: "Каре ягнёнка",
    stopMango: "Сорбет манго",
  },
  en: {
    navAnalytics: "Demo analytics",
    navDemo: "Demo bot",
    navContact: "Request contact",
    pageTitle: "Host AI — Telegram bot demo for shifts and visitors",
    heroTitle1: "One bot for every role.",
    heroTitle2: "Configured from a spreadsheet.",
    heroSub:
      "Staff get shifts, balance, stop-list, and visitor alerts in Telegram. Managers run everything in Google Sheets — no code, no training.",
    sheetsSetup: "Google Sheets · setup",
    sheetsConfig: "HostAI · Configuration",
    sheetsAccess: "Share",
    sheetDirectory: "Directory",
    sheetSchedule: "Shift schedule",
    sheetDirTitle: "Staff directory",
    sheetDirHint: "One employee per row. Level, department, and role are chosen from lists.",
    colLevel: "Level *",
    colDept: "Dept *",
    colRole: "Role *",
    colName: "Name *",
    colWeekday: "Weekday, ₸",
    colWeekend: "Weekend, ₸",
    colCode: "Code",
    employee: "Employee",
    scheduleHall: "Shift schedule · Floor",
    sheetsFootnote: "Changes to Directory and Shift schedule sync to the bot with no code.",
    botLabel: "Telegram bot",
    tapHint: "Tap the buttons inside the phone",
    online: "online",
    today: "today",
    now: "now",
    backToMenu: "← Menu",
    menuShort: "← Menu",
    hello: "Hi, Alex! 👋",
    shiftHelper: "I'm your shift assistant.",
    zone: "Zone",
    roleLabel: "Role",
    whatNeed: "What do you need?",
    floor: "Floor",
    waiter: "Waiter",
    hostess: "Hostess",
    manager: "Manager",
    entrance: "Entrance",
    allZones: "All zones",
    btnBalance: "💰 Balance",
    btnSales: "📊 Sales",
    btnStoplist: "🚫 Stop-list",
    btnLoyalty: "🎁 Loyalty",
    btnShifts: "📅 Shifts",
    btnKnowledge: "📚 Knowledge",
    btnRequest: "📝 Request",
    btnClose: "🔚 Closing",
    balTitle: "💰 Your balance",
    balToday: "Today",
    balWeek: "This week",
    balTips: "Tips today",
    balShift: "Shift",
    stopTitle: "🚫 Stop-list · today",
    stopUpdated: "Updated 14:32",
    shiftsTitle: "📅 Your shifts",
    dayOff: "day off",
    nextShift: "Next shift: tomorrow 17:00",
    salesTitle: "📊 Sales · today",
    salesRevenue: "Revenue",
    salesVisitors: "Visitors",
    salesAvg: "Avg check",
    salesVsYesterday: "vs yesterday",
    knowledgeTitle: "📚 Knowledge base",
    kbWine: "🍷 Wine list",
    kbOpen: "📋 Opening checklist",
    kbClose: "🔚 Shift closing",
    kbLoyalty: "🎁 Loyalty rules",
    kbAllergens: "⚠️ Allergens",
    endTitle: "🔚 Shift closing",
    endCash: "Cash drawer closed",
    endTables: "Tables reset",
    endSigned: "Checklist signed",
    endHandover: "Handover logged",
    visitorAlert: "Table #4 — regular visitor",
    visitorAlt: "Visitor",
    regular: "regular",
    visitPref: "12th visit · Dry Martini, no garnish",
    bonuses: "💎 4,200 points",
    visitorRecognized: "✓ Visitor recognized",
    latency: "⚡ 0.8 sec",
    pushExamples: "Push examples",
    pushVisitorTitle: "Visitor at entrance",
    pushVisitorDesc: "Camera recognizes a regular visitor.",
    pushShiftTitle: "Shift opening",
    pushShiftDesc: "Reminder 30 minutes before the shift.",
    pushChecklistTitle: "Checklist not closed",
    pushChecklistDesc: "If closing isn’t submitted by 00:30.",
    sendPush: "Send push",
    toastVisitor: "Table #4 — regular visitor: James M.",
    toastShift: "Shift in 30 min. Open the checklist.",
    toastChecklist: "Closing checklist not submitted. Deadline: 00:30",
    levelDirector: "Director",
    levelManager: "Manager",
    levelSenior: "Senior",
    levelStaff: "Staff",
    deptAdmin: "Admin",
    deptHostess: "Hostess",
    deptFloor: "Floor",
    deptBar: "Bar",
    deptHookah: "Hookah",
    deptKitchen: "Kitchen",
    roleAdmin: "Administrator",
    roleHostess: "Hostess",
    roleWaiter: "Waiter",
    roleBartender: "Bartender",
    roleHookah: "Hookah master",
    roleCook: "Cook",
    dayMon: "Mon",
    dayTue: "Tue",
    dayWed: "Wed",
    dayThu: "Thu",
    dayFri: "Fri",
    daySat: "Sat",
    daySun: "Sun",
    shiftMon25: "Mon 25",
    shiftWed27: "Wed 27",
    shiftSat30: "Sat 30",
    stopSalmon: "Salmon tartare",
    stopBurrata: "Burrata salad",
    stopLamb: "Rack of lamb",
    stopMango: "Mango sorbet",
  },
} as const

type DictKey = keyof typeof dict.ru

type LangCtx = {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: DictKey) => string
}

const LangContext = createContext<LangCtx | null>(null)

function useLang(): LangCtx {
  const ctx = useContext(LangContext)
  if (!ctx) throw new Error("useLang outside provider")
  return ctx
}

function readStoredLang(): Lang | null {
  try {
    const v = localStorage.getItem(LANG_KEY)
    if (v === "en" || v === "ru") return v
  } catch {
    /* ignore */
  }
  return null
}

const STAFF_RAW = [
  { level: "levelDirector", dept: "deptAdmin", role: "roleAdmin", name: "Танат", wd: 16500, we: 16500, code: "tn4a" },
  { level: "levelManager", dept: "deptAdmin", role: "roleAdmin", name: "Алмаз", wd: 15500, we: 15500, code: "alm2" },
  { level: "levelSenior", dept: "deptHostess", role: "roleHostess", name: "Акерке", wd: 14500, we: 14500, code: "akr1" },
  { level: "levelStaff", dept: "deptHostess", role: "roleHostess", name: "Нурамина", wd: 12000, we: 12000, code: "nur8" },
  { level: "levelStaff", dept: "deptHostess", role: "roleHostess", name: "Кунимай", wd: 12000, we: 12000, code: "knm3" },
  { level: "levelStaff", dept: "deptFloor", role: "roleWaiter", name: "Олжас", wd: 2000, we: 2000, code: "olz5" },
  { level: "levelStaff", dept: "deptFloor", role: "roleWaiter", name: "Айбар", wd: 2000, we: 2000, code: "ayb7" },
  { level: "levelStaff", dept: "deptFloor", role: "roleWaiter", name: "Алена", wd: 2000, we: 2000, code: "aln9" },
  { level: "levelStaff", dept: "deptFloor", role: "roleWaiter", name: "Катя", wd: 2000, we: 2000, code: "kat4" },
  { level: "levelStaff", dept: "deptFloor", role: "roleWaiter", name: "Дана", wd: 2000, we: 2000, code: "dan6" },
  { level: "levelSenior", dept: "deptBar", role: "roleBartender", name: "Саня", wd: 8000, we: 8000, code: "sny2" },
  { level: "levelStaff", dept: "deptBar", role: "roleBartender", name: "Руслан", wd: 9000, we: 9000, code: "rsl1" },
  { level: "levelSenior", dept: "deptHookah", role: "roleHookah", name: "Алтай", wd: 14500, we: 14500, code: "alt0" },
  { level: "levelStaff", dept: "deptHookah", role: "roleHookah", name: "Тима", wd: 12000, we: 12000, code: "tma8" },
  { level: "levelStaff", dept: "deptKitchen", role: "roleCook", name: "Макс", wd: 0, we: 0, code: "mks3" },
] as const

const SCHED_DAY_KEYS = [
  { short: "dayTue", num: "25" },
  { short: "dayWed", num: "26" },
  { short: "dayThu", num: "27" },
  { short: "dayFri", num: "28" },
  { short: "daySat", num: "29" },
  { short: "daySun", num: "30" },
  { short: "dayMon", num: "31" },
  { short: "dayTue", num: "1" },
  { short: "dayWed", num: "2" },
  { short: "dayThu", num: "3" },
  { short: "dayFri", num: "4" },
  { short: "daySat", num: "5" },
  { short: "daySun", num: "6" },
  { short: "dayMon", num: "7" },
] as const

const WEEKEND_IDX = [4, 5, 11, 12]

const SCHEDULE = [
  { name: "Олжас", s: ["", "", "", "", "", "", "", "11–2", "", "", "", "", "", ""] },
  { name: "Айбар", s: ["", "", "", "", "", "", "", "", "", "", "11–5", "", "", ""] },
  { name: "Алена", s: ["", "", "", "", "", "11–2", "", "", "", "", "", "", "", ""] },
  { name: "Катя", s: ["", "", "11–23", "", "", "", "", "", "", "", "", "", "", ""] },
  { name: "Дана", s: ["", "", "", "", "", "", "", "", "17–5", "", "", "", "", ""] },
  { name: "Чина", s: ["", "", "", "16–4", "", "", "", "", "", "", "", "", "", ""] },
  { name: "Макс", s: ["", "", "", "", "", "", "", "", "", "", "", "", "", ""] },
  { name: "Димаш", s: ["", "", "", "", "", "", "", "", "", "17–5", "", "", "", ""] },
  { name: "Хайдар", s: ["", "", "", "", "", "", "11–2", "", "", "", "", "", "", ""] },
]

function PushToast({ type, onDone }: { type: PushType; onDone: () => void }) {
  const { t } = useLang()
  const [exit, setExit] = useState(false)
  const close = useCallback(() => {
    setExit(true)
    setTimeout(onDone, 350)
  }, [onDone])
  useEffect(() => {
    const timer = setTimeout(close, 5500)
    return () => clearTimeout(timer)
  }, [close])
  if (!type) return null

  const body = {
    guest: t("toastVisitor"),
    "shift-open": t("toastShift"),
    checklist: t("toastChecklist"),
  }[type]

  return (
    <div
      onClick={close}
      className="cursor-pointer"
      style={{
        position: "fixed",
        top: 16,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 1000,
        width: 340,
        animation: exit
          ? "toastOut .35s ease forwards"
          : "toastIn .4s cubic-bezier(.16,1,.3,1) forwards",
      }}
    >
      <div
        style={{
          background: "rgba(255,255,255,0.96)",
          backdropFilter: "blur(20px)",
          border: "1px solid #d8dee8",
          borderRadius: 16,
          padding: "12px 16px",
          boxShadow: "0 12px 40px rgba(28,36,48,0.16)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: "#2AABEE",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
              flexShrink: 0,
            }}
          >
            ✈️
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#1c2430" }}>HoReCa Bot</p>
            <p
              style={{
                margin: 0,
                fontSize: 13,
                color: "#4a5568",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {body}
            </p>
          </div>
          <span style={{ fontSize: 12, color: "#8a94a6", flexShrink: 0 }}>{t("now")}</span>
        </div>
      </div>
    </div>
  )
}

function TelegramPhone({ screen, onNav }: { screen: BotScreen; onNav: (s: BotScreen) => void }) {
  const { t } = useLang()

  const Bubble = ({ children }: { children: React.ReactNode }) => (
    <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
      <div
        style={{
          width: 30,
          height: 30,
          borderRadius: "50%",
          background: "linear-gradient(135deg,#2AABEE,#1a8cd8)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 14,
          flexShrink: 0,
          marginTop: 2,
        }}
      >
        🤖
      </div>
      <div
        style={{
          background: "#fff",
          borderRadius: "16px 16px 16px 4px",
          padding: "10px 12px",
          maxWidth: 214,
          fontSize: 13.5,
          color: "#1c2430",
          lineHeight: 1.55,
          boxShadow: "0 1px 2px rgba(28,36,48,0.08)",
        }}
      >
        {children}
      </div>
    </div>
  )

  const Btn = ({ label, onClick }: { label: string; onClick?: () => void }) => (
    <button
      onClick={onClick}
      style={{
        background: "#fff",
        border: "1px solid #d5dde8",
        borderRadius: 8,
        color: "#1c4b73",
        fontSize: 12.5,
        fontWeight: 600,
        padding: "8px 6px",
        cursor: "pointer",
        textAlign: "center",
        width: "100%",
        boxShadow: "0 1px 1px rgba(28,36,48,0.04)",
      }}
    >
      {label}
    </button>
  )

  const BackBtn = () => (
    <div style={{ marginTop: 8 }}>
      <Btn label={t("backToMenu")} onClick={() => onNav("menu")} />
    </div>
  )

  const ts = (time: string) => (
    <span style={{ fontSize: 10, color: "#8a94a6", float: "right", marginTop: 4, marginLeft: 8 }}>
      {time} ✓✓
    </span>
  )

  const menuBtns = [
    [t("btnBalance"), "balance"],
    [t("btnStoplist"), "stoplist"],
    [t("btnSales"), "sales"],
    [t("btnLoyalty"), "menu"],
    [t("btnShifts"), "shifts"],
    [t("btnKnowledge"), "knowledge"],
    [t("btnRequest"), "menu"],
    [t("btnClose"), "endofday"],
  ] as const

  const screens: Record<BotScreen, React.ReactNode> = {
    menu: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          {t("hello")}
          <br />
          {t("shiftHelper")}
          <br />
          <span style={{ color: "#5b6b80" }}>{t("zone")}:</span> <b>{t("floor")}</b> ·{" "}
          <span style={{ color: "#5b6b80" }}>{t("roleLabel")}:</span> <b>{t("waiter")}</b>
          <br />
          {t("whatNeed")}
          {ts("11:04")}
        </Bubble>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5, marginTop: 6 }}>
          {menuBtns.map(([label, target]) => (
            <Btn key={label} label={label} onClick={() => onNav(target)} />
          ))}
        </div>
      </div>
    ),
    balance: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <span style={{ color: "#0b7dba", fontWeight: 700 }}>{t("balTitle")}</span>
          <br />
          <br />
          <span style={{ color: "#5b6b80" }}>{t("balToday")}</span>
          <br />
          <span style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 15, fontWeight: 700 }}>3 200 ₸</span>
          <br />
          <br />
          <span style={{ color: "#5b6b80" }}>{t("balWeek")}</span>
          <br />
          <span style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 14 }}>18 500 ₸</span>
          <br />
          <br />
          <span style={{ color: "#5b6b80" }}>{t("balTips")}</span>{" "}
          <span style={{ color: "#15803d", fontFamily: "JetBrains Mono, monospace" }}>+800 ₸</span>
          <br />
          <span style={{ color: "#5b6b80" }}>{t("balShift")}</span> {t("floor")} · 11:00–23:00
          {ts("11:07")}
        </Bubble>
        <BackBtn />
      </div>
    ),
    stoplist: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <span style={{ color: "#c62828", fontWeight: 700 }}>{t("stopTitle")}</span>
          <br />
          <br />
          {([t("stopSalmon"), t("stopBurrata"), t("stopLamb"), t("stopMango")] as const).map((i) => (
            <span key={i} style={{ display: "block" }}>
              <span style={{ color: "#c62828" }}>✕</span> {i}
              <br />
            </span>
          ))}
          <span style={{ color: "#8a94a6", fontSize: 11 }}>{t("stopUpdated")}</span>
          {ts("11:08")}
        </Bubble>
        <BackBtn />
      </div>
    ),
    shifts: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <span style={{ color: "#4338ca", fontWeight: 700 }}>{t("shiftsTitle")}</span>
          <br />
          <br />
          {(
            [
              { d: t("shiftMon25"), time: "11:00–23:00", tag: "today" as const },
              { d: t("shiftWed27"), time: "17:00–05:00", tag: "" as const },
              { d: t("shiftSat30"), time: "11:00–05:00", tag: "dayOff" as const },
            ]
          ).map((s) => (
            <span key={s.d} style={{ display: "flex", justifyContent: "space-between", marginBottom: 4, gap: 6 }}>
              <span style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 12 }}>{s.d}</span>
              <span style={{ fontSize: 12 }}>{s.time}</span>
              {s.tag ? (
                <span
                  style={{
                    fontSize: 10,
                    padding: "0 6px",
                    borderRadius: 4,
                    background: s.tag === "today" ? "#dcfce7" : "#eef2ff",
                    color: s.tag === "today" ? "#15803d" : "#4338ca",
                  }}
                >
                  {s.tag === "today" ? t("today") : t("dayOff")}
                </span>
              ) : null}
            </span>
          ))}
          <br />
          <span style={{ color: "#5b6b80", fontSize: 11 }}>{t("nextShift")}</span>
          {ts("11:09")}
        </Bubble>
        <BackBtn />
      </div>
    ),
    sales: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <span style={{ color: "#15803d", fontWeight: 700 }}>{t("salesTitle")}</span>
          <br />
          <br />
          {(
            [
              [t("salesRevenue"), "312 400 ₸"],
              [t("salesVisitors"), "47"],
              [t("salesAvg"), "6 647 ₸"],
            ] as const
          ).map(([k, v]) => (
            <span key={k} style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <span style={{ color: "#5b6b80" }}>{k}</span>
              <span style={{ fontFamily: "JetBrains Mono, monospace", fontWeight: 600 }}>{v}</span>
            </span>
          ))}
          <span style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "#5b6b80" }}>{t("salesVsYesterday")}</span>
            <span style={{ color: "#15803d", fontWeight: 700 }}>+14%</span>
          </span>
          {ts("11:10")}
        </Bubble>
        <BackBtn />
      </div>
    ),
    knowledge: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <span style={{ color: "#b45309", fontWeight: 700 }}>{t("knowledgeTitle")}</span>
          <br />
          <br />
          {([t("kbWine"), t("kbOpen"), t("kbClose"), t("kbLoyalty"), t("kbAllergens")] as const).map((i) => (
            <span
              key={i}
              style={{
                display: "block",
                marginBottom: 6,
                borderBottom: "1px solid #edf1f6",
                paddingBottom: 4,
              }}
            >
              {i}
            </span>
          ))}
          {ts("11:11")}
        </Bubble>
        <BackBtn />
      </div>
    ),
    endofday: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <span style={{ color: "#c2410c", fontWeight: 700 }}>{t("endTitle")}</span>
          <br />
          <br />
          {(
            [
              { done: true, l: t("endCash") },
              { done: true, l: t("endTables") },
              { done: false, l: t("endSigned") },
              { done: false, l: t("endHandover") },
            ] as const
          ).map((i) => (
            <span key={i.l} style={{ display: "flex", gap: 6, marginBottom: 5 }}>
              <span style={{ color: i.done ? "#15803d" : "#c2410c" }}>{i.done ? "✓" : "○"}</span>
              <span style={{ color: i.done ? "#3d4a5c" : "#c2410c" }}>{i.l}</span>
            </span>
          ))}
          {ts("23:52")}
        </Bubble>
        <BackBtn />
      </div>
    ),
    guest: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
            <span style={{ color: "#d97706", fontSize: 13 }}>⚠</span>
            <span style={{ fontWeight: 700, fontSize: 13 }}>{t("visitorAlert")}</span>
          </div>
          <div style={{ borderRadius: 10, overflow: "hidden", marginBottom: 8, position: "relative", height: 110 }}>
            <img
              src="https://images.unsplash.com/photo-1556157382-97eda2d62296?w=400&h=240&fit=crop&auto=format"
              alt={t("visitorAlt")}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div
                style={{
                  width: 58,
                  height: 74,
                  border: "2px solid #2AABEE",
                  borderRadius: 4,
                  boxShadow: "0 0 14px rgba(42,171,238,0.55)",
                }}
              />
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <span style={{ fontWeight: 700, fontSize: 14 }}>James M.</span>
            <span
              style={{
                fontSize: 10,
                padding: "1px 8px",
                borderRadius: 10,
                background: "#e8f6fd",
                color: "#0b7dba",
              }}
            >
              {t("regular")}
            </span>
          </div>
          <span style={{ color: "#4a5568", display: "block", marginBottom: 4 }}>{t("visitPref")}</span>
          <span style={{ color: "#4338ca" }}>{t("bonuses")}</span>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
            <span style={{ color: "#15803d", fontSize: 11 }}>{t("visitorRecognized")}</span>
            <span style={{ color: "#b45309", fontSize: 11 }}>{t("latency")}</span>
          </div>
          {ts("09:41")}
        </Bubble>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5, marginTop: 6 }}>
          <Btn label={t("btnBalance")} onClick={() => onNav("balance")} />
          <Btn label={t("btnStoplist")} onClick={() => onNav("stoplist")} />
          <Btn label={t("btnShifts")} onClick={() => onNav("shifts")} />
          <Btn label={t("menuShort")} onClick={() => onNav("menu")} />
        </div>
      </div>
    ),
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div id="phone-demo" style={{ position: "relative", width: 300, flexShrink: 0 }}>
        <div
          style={{
            position: "absolute",
            right: -3,
            top: 118,
            width: 4,
            height: 52,
            background: "#1a1c20",
            borderRadius: "0 3px 3px 0",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: -3,
            top: 98,
            width: 4,
            height: 28,
            background: "#1a1c20",
            borderRadius: "3px 0 0 3px",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: -3,
            top: 134,
            width: 4,
            height: 44,
            background: "#1a1c20",
            borderRadius: "3px 0 0 3px",
          }}
        />
        <div
          style={{
            width: 300,
            background: "#14171c",
            borderRadius: 46,
            border: "4px solid #d7dbe3",
            boxShadow:
              "0 0 0 1px #9aa1ad, inset 0 0 0 2px #050608, 0 28px 50px rgba(20,24,32,0.35)",
            padding: "18px 16px 20px",
          }}
        >
          <div
            style={{
              position: "relative",
              borderRadius: 32,
              overflow: "hidden",
              background: "#fff",
              boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.35)",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 8,
                left: "50%",
                transform: "translateX(-50%)",
                width: 92,
                height: 22,
                background: "#111318",
                borderRadius: 12,
                zIndex: 2,
              }}
            />
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "12px 16px 4px",
                background: "#fff",
                fontSize: 12,
                color: "#1c2430",
                fontWeight: 600,
              }}
            >
              <span>11:04</span>
              <div style={{ display: "flex", gap: 4, alignItems: "center", fontSize: 10, color: "#4a5568" }}>
                <span>●●●</span>
                <span>Wi‑Fi</span>
                <span>🔋</span>
              </div>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "8px 14px 10px",
                background: "#fff",
                borderBottom: "1px solid #edf1f6",
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  background: "linear-gradient(135deg,#2AABEE,#1a8cd8)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 18,
                  flexShrink: 0,
                }}
              >
                🤖
              </div>
              <div>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: "#1c2430" }}>HoReCa Bot</p>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <div
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      background: "#22c55e",
                      animation: "pulse 2s infinite",
                    }}
                  />
                  <span style={{ fontSize: 11, color: "#15803d" }}>{t("online")}</span>
                </div>
              </div>
            </div>
            <div
              style={{
                background: "#dce8f2",
                padding: "12px 10px 18px",
                minHeight: 420,
                maxHeight: 420,
                overflowY: "auto",
              }}
            >
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}>
                <span
                  style={{
                    fontSize: 11,
                    padding: "2px 10px",
                    borderRadius: 10,
                    background: "rgba(255,255,255,0.7)",
                    color: "#5b6b80",
                  }}
                >
                  {t("today")}
                </span>
              </div>
              {screens[screen]}
            </div>
            <div
              style={{
                position: "absolute",
                bottom: 6,
                left: "50%",
                transform: "translateX(-50%)",
                width: 108,
                height: 4,
                background: "rgba(28,36,48,0.28)",
                borderRadius: 4,
              }}
            />
          </div>
        </div>
      </div>
      <p style={{ fontSize: 12, color: "#5b6b80", margin: "10px 0 0", textAlign: "center", lineHeight: 1.4 }}>
        {t("tapHint")}
      </p>
    </div>
  )
}

const cellStyle = (opts?: React.CSSProperties): React.CSSProperties => ({
  border: "1px solid #e2e8f0",
  padding: "5px 8px",
  fontSize: 12.5,
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
  color: "#1c2430",
  maxWidth: 170,
  ...opts,
})

const hdr = (extra?: React.CSSProperties): React.CSSProperties => ({
  ...cellStyle({
    background: "#f4f6f8",
    color: "#5b6b80",
    textAlign: "center",
    fontSize: 11,
    fontWeight: 600,
    ...extra,
  }),
})

function RowNum({ n }: { n: number }) {
  return <td style={hdr({ width: 28, padding: "5px 4px" })}>{n}</td>
}

function DirectorySheet() {
  const { lang, t } = useLang()
  const cols = ["A", "B", "C", "D", "E", "F", "G"]
  const locale = lang === "en" ? "en-US" : "ru-RU"
  return (
    <div style={{ overflow: "auto", maxHeight: 340, background: "#fff" }}>
      <table style={{ borderCollapse: "collapse", fontSize: 12.5, minWidth: 640, width: "100%" }}>
        <thead>
          <tr>
            <th style={hdr({ width: 28 })} />
            {cols.map((c) => (
              <th key={c} style={hdr({ minWidth: 88 })}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <RowNum n={1} />
            <td colSpan={7} style={cellStyle({ fontWeight: 700, fontSize: 15, background: "#eef8f1" })}>
              {t("sheetDirTitle")}
            </td>
          </tr>
          <tr>
            <RowNum n={2} />
            <td colSpan={7} style={cellStyle({ color: "#4a5568", fontSize: 12 })}>
              {t("sheetDirHint")}
            </td>
          </tr>
          <tr>
            <RowNum n={3} />
            {[t("colLevel"), t("colDept"), t("colRole"), t("colName"), t("colWeekday"), t("colWeekend"), t("colCode")].map(
              (h) => (
                <td key={h} style={cellStyle({ fontWeight: 700, background: "#f1f3f4", borderBottom: "2px solid #c5cdd8" })}>
                  {h}
                </td>
              ),
            )}
          </tr>
          {STAFF_RAW.map((s, i) => (
            <tr key={s.code} style={{ background: i % 2 === 0 ? "#fff" : "#f8fafc" }}>
              <RowNum n={i + 4} />
              <td style={cellStyle({ background: "#fff8e1" })}>{t(s.level)}</td>
              <td style={cellStyle({ background: "#fff8e1" })}>{t(s.dept)}</td>
              <td style={cellStyle({ background: "#fff8e1" })}>{t(s.role)}</td>
              <td style={cellStyle({ fontWeight: 600 })}>{s.name}</td>
              <td style={cellStyle({ textAlign: "right", fontFamily: "JetBrains Mono, monospace" })}>
                {s.wd > 0 ? s.wd.toLocaleString(locale) : ""}
              </td>
              <td style={cellStyle({ textAlign: "right", fontFamily: "JetBrains Mono, monospace" })}>
                {s.we > 0 ? s.we.toLocaleString(locale) : ""}
              </td>
              <td style={cellStyle({ color: "#8a94a6", fontSize: 11 })}>…{s.code}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ScheduleSheet() {
  const { t } = useLang()
  return (
    <div style={{ overflow: "auto", maxHeight: 340, background: "#fff" }}>
      <table style={{ borderCollapse: "collapse", fontSize: 12.5 }}>
        <thead>
          <tr>
            <th style={hdr({ width: 28 })} />
            <th
              style={{
                ...cellStyle({ fontWeight: 700, background: "#e8f4ec", textAlign: "center" }),
                minWidth: 88,
                position: "sticky",
                left: 0,
                zIndex: 2,
              }}
            >
              {t("employee")}
            </th>
            {SCHED_DAY_KEYS.map((d, i) => (
              <th
                key={`${d.short}-${d.num}`}
                style={{
                  ...cellStyle({
                    background: WEEKEND_IDX.includes(i) ? "#fdecea" : "#f1f3f4",
                    textAlign: "center",
                    fontWeight: 700,
                    minWidth: 52,
                  }),
                  color: WEEKEND_IDX.includes(i) ? "#c5221f" : "#1c2430",
                }}
              >
                <div>{t(d.short)}</div>
                <div style={{ fontWeight: 400, color: "#8a94a6" }}>{d.num}</div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SCHEDULE.map((row, ri) => (
            <tr key={row.name} style={{ background: ri % 2 === 0 ? "#fff" : "#f8fafc" }}>
              <RowNum n={ri + 2} />
              <td
                style={{
                  ...cellStyle({ fontWeight: 700, background: "#f4f9f5", textAlign: "center" }),
                  position: "sticky",
                  left: 0,
                  zIndex: 1,
                }}
              >
                {row.name}
              </td>
              {row.s.map((shift, si) => (
                <td
                  key={si}
                  style={cellStyle({
                    textAlign: "center",
                    background: shift && WEEKEND_IDX.includes(si) ? "#fef2f2" : shift ? "#e8f5e9" : "#fff",
                    fontWeight: shift ? 700 : 400,
                    color: shift && WEEKEND_IDX.includes(si) ? "#c5221f" : shift ? "#137333" : "#d0d5dd",
                  })}
                >
                  {shift || "·"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function GoogleSheetsPanel({ tab, setTab }: { tab: SheetTab; setTab: (t: SheetTab) => void }) {
  const { t } = useLang()
  const sheetTabs: { id: SheetTab; label: string }[] = [
    { id: "directory", label: t("sheetDirectory") },
    { id: "schedule", label: t("sheetSchedule") },
  ]

  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <span style={{ fontSize: 15 }}>📊</span>
        <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.04em", color: "#4a5568" }}>
          {t("sheetsSetup")}
        </span>
      </div>
      <div
        style={{
          borderRadius: 14,
          overflow: "hidden",
          border: "1px solid #d8dee8",
          boxShadow: "0 8px 24px rgba(28,36,48,0.06)",
          background: "#fff",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 12px",
            background: "#f8f9fa",
            borderBottom: "1px solid #e6ebf2",
          }}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <rect width="18" height="18" rx="2" fill="#0f9d58" />
            <rect x="4" y="4" width="4" height="4" fill="white" opacity=".9" />
            <rect x="10" y="4" width="4" height="4" fill="white" opacity=".9" />
            <rect x="4" y="10" width="4" height="4" fill="white" opacity=".9" />
            <rect x="10" y="10" width="4" height="4" fill="white" opacity=".9" />
          </svg>
          <span style={{ fontSize: 14, fontWeight: 700, color: "#1c2430" }}>{t("sheetsConfig")}</span>
          <button
            style={{
              marginLeft: "auto",
              fontSize: 12,
              padding: "4px 12px",
              borderRadius: 6,
              border: "1px solid #d8dee8",
              background: "#fff",
              color: "#1c2430",
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            {t("sheetsAccess")}
          </button>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "6px 12px",
            background: "#fff",
            borderBottom: "1px solid #edf1f6",
            fontSize: 12,
          }}
        >
          <span style={{ color: "#8a94a6", minWidth: 28, fontFamily: "JetBrains Mono, monospace" }}>A1</span>
          <div style={{ width: 1, height: 14, background: "#d8dee8" }} />
          <span style={{ color: "#4a5568" }}>{tab === "directory" ? t("sheetDirTitle") : t("scheduleHall")}</span>
        </div>
        {tab === "directory" ? <DirectorySheet /> : <ScheduleSheet />}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            background: "#f8f9fa",
            borderTop: "1px solid #e6ebf2",
          }}
        >
          {sheetTabs.map((tabItem) => (
            <button
              key={tabItem.id}
              onClick={() => setTab(tabItem.id)}
              style={{
                padding: "8px 16px",
                fontSize: 13,
                cursor: "pointer",
                border: "none",
                borderTop: tab === tabItem.id ? "2px solid #0f9d58" : "2px solid transparent",
                color: tab === tabItem.id ? "#0f9d58" : "#4a5568",
                fontWeight: tab === tabItem.id ? 700 : 500,
                background: tab === tabItem.id ? "#e6f4ea" : "transparent",
                whiteSpace: "nowrap",
              }}
            >
              {tabItem.label}
            </button>
          ))}
        </div>
      </div>
      <p style={{ margin: "10px 0 0", fontSize: 13, color: "#4a5568", lineHeight: 1.5 }}>
        {t("sheetsFootnote")}
      </p>
    </div>
  )
}

function PushColumn({ onSimulate }: { onSimulate: (type: Exclude<PushType, null>) => void }) {
  const { t } = useLang()
  const items: {
    type: Exclude<PushType, null>
    icon: string
    title: string
    desc: string
    color: string
  }[] = [
    {
      type: "guest",
      icon: "👤",
      title: t("pushVisitorTitle"),
      desc: t("pushVisitorDesc"),
      color: "#0b7dba",
    },
    {
      type: "shift-open",
      icon: "⏰",
      title: t("pushShiftTitle"),
      desc: t("pushShiftDesc"),
      color: "#b45309",
    },
    {
      type: "checklist",
      icon: "📋",
      title: t("pushChecklistTitle"),
      desc: t("pushChecklistDesc"),
      color: "#c2410c",
    },
  ]

  return (
    <div id="push-demo">
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
        <span style={{ fontSize: 13 }}>🔔</span>
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.04em", color: "#5b6b80" }}>
          {t("pushExamples")}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {items.map((item) => (
          <div
            key={item.type}
            style={{
              borderRadius: 10,
              padding: "10px 10px 8px",
              background: "#fff",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ display: "flex", gap: 8, alignItems: "flex-start", marginBottom: 8 }}>
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 8,
                  background: "#f4f7fb",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 14,
                  flexShrink: 0,
                }}
              >
                {item.icon}
              </div>
              <div>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 650, color: "#1c2430" }}>{item.title}</p>
                <p style={{ margin: "2px 0 0", fontSize: 11.5, color: "#5b6b80", lineHeight: 1.4 }}>{item.desc}</p>
              </div>
            </div>
            <button
              onClick={() => onSimulate(item.type)}
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                borderRadius: 8,
                padding: "7px 8px",
                border: "1px solid #d5dde8",
                background: "#f8fafc",
                color: item.color,
                fontWeight: 600,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              🔔 {t("sendPush")}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

function LangToggle() {
  const { lang, setLang } = useLang()
  const btn = (code: Lang, label: string) => (
    <button
      type="button"
      onClick={() => setLang(code)}
      aria-pressed={lang === code}
      style={{
        background: "transparent",
        border: "none",
        padding: "2px 4px",
        cursor: "pointer",
        color: "#fff",
        fontSize: 12,
        fontWeight: lang === code ? 700 : 500,
        opacity: lang === code ? 1 : 0.55,
        letterSpacing: "0.04em",
      }}
    >
      {label}
    </button>
  )
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 2,
        padding: "6px 8px",
        borderRadius: 10,
        border: "1px solid rgba(255,255,255,0.28)",
      }}
      aria-label="Language"
    >
      {btn("ru", "RU")}
      <span style={{ color: "rgba(255,255,255,0.45)", fontSize: 11 }}>|</span>
      {btn("en", "EN")}
    </div>
  )
}

export default function App() {
  const [lang, setLangState] = useState<Lang>(() => readStoredLang() ?? "ru")
  const [botScreen, setBotScreen] = useState<BotScreen>("menu")
  const [sheetTab, setSheetTab] = useState<SheetTab>("directory")
  const [push, setPush] = useState<PushType>(null)
  const [pushKey, setPushKey] = useState(0)

  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    try {
      localStorage.setItem(LANG_KEY, l)
    } catch {
      /* ignore */
    }
  }, [])

  const t = useCallback((key: DictKey) => dict[lang][key], [lang])

  useEffect(() => {
    document.documentElement.lang = lang
    document.title = dict[lang].pageTitle
  }, [lang])

  useEffect(() => {
    if (readStoredLang()) return
    let cancelled = false
    fetch("https://get.geojs.io/v1/ip/country.json", { credentials: "omit" })
      .then((r) => r.json())
      .then((d: { country?: string; country_code?: string }) => {
        if (cancelled || readStoredLang()) return
        setLang(langFromCountry(d?.country || d?.country_code))
      })
      .catch(() => {
        if (!cancelled && !readStoredLang()) setLang("ru")
      })
    return () => {
      cancelled = true
    }
  }, [setLang])

  const triggerPush = (type: Exclude<PushType, null>) => {
    setPush(null)
    setTimeout(() => {
      setPush(type)
      setPushKey((k) => k + 1)
      if (type === "guest") setBotScreen("guest")
      if (type === "checklist") setBotScreen("endofday")
      if (type === "shift-open") setBotScreen("shifts")
    }, 60)
  }

  const role =
    botScreen === "guest"
      ? { emoji: "🎩", role: t("hostess"), zone: t("entrance") }
      : botScreen === "sales"
        ? { emoji: "👔", role: t("manager"), zone: t("allZones") }
        : { emoji: "🧑‍🍳", role: t("waiter"), zone: t("floor") }

  const linkStyle = (active?: boolean): React.CSSProperties => ({
    display: "inline-flex",
    alignItems: "center",
    padding: "11px 16px",
    borderRadius: 12,
    border: active ? "1px solid rgba(255,255,255,0.55)" : "1px solid rgba(255,255,255,0.4)",
    color: "#fff",
    textDecoration: "none",
    fontSize: 14,
    fontWeight: 700,
  })

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      <div style={{ minHeight: "100vh", background: "#f4f7fb", color: "#1c2430" }}>
        <style>{`
          @keyframes toastIn  { from{transform:translateX(-50%) translateY(-110%);opacity:0} to{transform:translateX(-50%) translateY(0);opacity:1} }
          @keyframes toastOut { from{transform:translateX(-50%) translateY(0);opacity:1} to{transform:translateX(-50%) translateY(-110%);opacity:0} }
          @keyframes msgIn    { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
          @keyframes pulse    { 0%,100%{opacity:1} 50%{opacity:0.35} }
          * { box-sizing: border-box; }
        `}</style>

        {push && <PushToast key={pushKey} type={push} onDone={() => setPush(null)} />}

        <header
          style={{
            position: "sticky",
            top: 0,
            zIndex: 40,
            borderBottom: "1px solid rgba(255,255,255,0.08)",
            padding: "14px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            background: "#0a332c",
            flexWrap: "wrap",
          }}
        >
          <a
            href="../"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              textDecoration: "none",
              color: "#fff",
              fontFamily: "Newsreader, Georgia, serif",
              fontSize: 24,
              fontWeight: 700,
              letterSpacing: "-0.02em",
            }}
          >
            <img
              src="../img/logo-hostai.png"
              alt=""
              width={34}
              height={34}
              style={{ objectFit: "contain", filter: "brightness(0) invert(1)" }}
            />
            Host AI
          </a>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <a href="/demoanalytics/" style={linkStyle()}>
              {t("navAnalytics")}
            </a>
            <a href="/demobot/" style={linkStyle(true)}>
              {t("navDemo")}
            </a>
            <a
              href="../?lead=1"
              style={{
                display: "inline-flex",
                alignItems: "center",
                padding: "11px 16px",
                borderRadius: 12,
                border: "1px solid transparent",
                background: "#fff",
                color: "#06241f",
                textDecoration: "none",
                fontSize: 14,
                fontWeight: 700,
              }}
            >
              {t("navContact")}
            </a>
            <LangToggle />
          </div>
        </header>

        <div style={{ padding: "18px 24px 8px", maxWidth: 1320, margin: "0 auto" }}>
          <h1 style={{ margin: "0 0 6px", fontSize: "clamp(22px, 3vw, 30px)", fontWeight: 800, lineHeight: 1.25, color: "#1c2430" }}>
            {t("heroTitle1")}{" "}
            <span style={{ color: "#0b7dba" }}>{t("heroTitle2")}</span>
          </h1>
          <p style={{ margin: 0, fontSize: 15, color: "#3d4a5c", maxWidth: 760, lineHeight: 1.55 }}>
            {t("heroSub")}
          </p>
        </div>

        <section
          style={{
            maxWidth: 1320,
            margin: "16px auto 0",
            padding: "0 24px 28px",
            display: "grid",
            gridTemplateColumns: "minmax(0,1.2fr) 320px 220px",
            gap: 20,
            alignItems: "start",
          }}
          className="demo-grid"
        >
          <GoogleSheetsPanel tab={sheetTab} setTab={setSheetTab} />
          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10, gap: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.04em", color: "#4a5568" }}>
                ✈️ {t("botLabel")}
              </span>
              <span
                style={{
                  fontSize: 12,
                  background: "#fff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 999,
                  padding: "3px 10px",
                  color: "#1c2430",
                  fontWeight: 600,
                }}
              >
                {role.emoji} {role.role} · {role.zone}
              </span>
            </div>
            <TelegramPhone screen={botScreen} onNav={setBotScreen} />
          </div>
          <PushColumn onSimulate={triggerPush} />
        </section>

        <style>{`
          @media (max-width: 1100px) {
            .demo-grid {
              grid-template-columns: 1fr !important;
            }
          }
        `}</style>
      </div>
    </LangContext.Provider>
  )
}
