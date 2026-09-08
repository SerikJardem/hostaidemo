import React, { useCallback, useEffect, useState } from "react"

type SheetTab = "directory" | "schedule"
type BotScreen = "menu" | "balance" | "stoplist" | "shifts" | "sales" | "knowledge" | "endofday" | "guest"
type PushType = "guest" | "shift-open" | "checklist" | null

const STAFF = [
  { level: "Директор", dept: "Администрация", role: "Администратор", name: "Танат", wd: 16500, we: 16500, code: "tn4a" },
  { level: "Менеджер", dept: "Администрация", role: "Администратор", name: "Алмаз", wd: 15500, we: 15500, code: "alm2" },
  { level: "Старший", dept: "Хостес", role: "Хостес", name: "Акерке", wd: 14500, we: 14500, code: "akr1" },
  { level: "Сотрудник", dept: "Хостес", role: "Хостес", name: "Нурамина", wd: 12000, we: 12000, code: "nur8" },
  { level: "Сотрудник", dept: "Хостес", role: "Хостес", name: "Кунимай", wd: 12000, we: 12000, code: "knm3" },
  { level: "Сотрудник", dept: "Зал", role: "Официант", name: "Олжас", wd: 2000, we: 2000, code: "olz5" },
  { level: "Сотрудник", dept: "Зал", role: "Официант", name: "Айбар", wd: 2000, we: 2000, code: "ayb7" },
  { level: "Сотрудник", dept: "Зал", role: "Официант", name: "Алена", wd: 2000, we: 2000, code: "aln9" },
  { level: "Сотрудник", dept: "Зал", role: "Официант", name: "Катя", wd: 2000, we: 2000, code: "kat4" },
  { level: "Сотрудник", dept: "Зал", role: "Официант", name: "Дана", wd: 2000, we: 2000, code: "dan6" },
  { level: "Старший", dept: "Бар", role: "Бармен", name: "Саня", wd: 8000, we: 8000, code: "sny2" },
  { level: "Сотрудник", dept: "Бар", role: "Бармен", name: "Руслан", wd: 9000, we: 9000, code: "rsl1" },
  { level: "Старший", dept: "Кальянная", role: "Кальян-мастер", name: "Алтай", wd: 14500, we: 14500, code: "alt0" },
  { level: "Сотрудник", dept: "Кальянная", role: "Кальян-мастер", name: "Тима", wd: 12000, we: 12000, code: "tma8" },
  { level: "Сотрудник", dept: "Кухня", role: "Повар", name: "Макс", wd: 0, we: 0, code: "mks3" },
]

const SCHED_DAYS = [
  { short: "Вт", num: "25" }, { short: "Ср", num: "26" }, { short: "Чт", num: "27" },
  { short: "Пт", num: "28" }, { short: "Сб", num: "29" }, { short: "Вс", num: "30" },
  { short: "Пн", num: "31" }, { short: "Вт", num: "1" }, { short: "Ср", num: "2" },
  { short: "Чт", num: "3" }, { short: "Пт", num: "4" }, { short: "Сб", num: "5" },
  { short: "Вс", num: "6" }, { short: "Пн", num: "7" },
]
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
  const [exit, setExit] = useState(false)
  const close = useCallback(() => {
    setExit(true)
    setTimeout(onDone, 350)
  }, [onDone])
  useEffect(() => {
    const t = setTimeout(close, 5500)
    return () => clearTimeout(t)
  }, [close])
  if (!type) return null

  const data = {
    guest: { body: "Стол №4 — постоянный гость: James M." },
    "shift-open": { body: "Через 30 мин смена. Откройте чек-лист." },
    checklist: { body: "Чек-лист закрытия не сдан. Дедлайн: 00:30" },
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
              {data.body}
            </p>
          </div>
          <span style={{ fontSize: 12, color: "#8a94a6", flexShrink: 0 }}>сейчас</span>
        </div>
      </div>
    </div>
  )
}

function TelegramPhone({ screen, onNav }: { screen: BotScreen; onNav: (s: BotScreen) => void }) {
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
      <Btn label="← В меню" onClick={() => onNav("menu")} />
    </div>
  )

  const ts = (t: string) => (
    <span style={{ fontSize: 10, color: "#8a94a6", float: "right", marginTop: 4, marginLeft: 8 }}>
      {t} ✓✓
    </span>
  )

  const screens: Record<BotScreen, React.ReactNode> = {
    menu: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          Привет, Алекс! 👋
          <br />
          Я помощник по сменам.
          <br />
          <span style={{ color: "#5b6b80" }}>Зона:</span> <b>Зал</b> ·{" "}
          <span style={{ color: "#5b6b80" }}>Роль:</span> <b>Официант</b>
          <br />
          Что нужно?
          {ts("11:04")}
        </Bubble>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5, marginTop: 6 }}>
          {(
            [
              ["💰 Баланс", "balance"],
              ["🚫 Стоп-лист", "stoplist"],
              ["📊 Продажи", "sales"],
              ["🎁 Лояльность", "menu"],
              ["📅 Смены", "shifts"],
              ["📚 База знаний", "knowledge"],
              ["📝 Заявка", "menu"],
              ["🔚 Закрытие", "endofday"],
            ] as const
          ).map(([label, target]) => (
            <Btn key={label} label={label} onClick={() => onNav(target)} />
          ))}
        </div>
      </div>
    ),
    balance: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <span style={{ color: "#0b7dba", fontWeight: 700 }}>💰 Ваш баланс</span>
          <br />
          <br />
          <span style={{ color: "#5b6b80" }}>Сегодня</span>
          <br />
          <span style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 15, fontWeight: 700 }}>3 200 ₸</span>
          <br />
          <br />
          <span style={{ color: "#5b6b80" }}>Эта неделя</span>
          <br />
          <span style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 14 }}>18 500 ₸</span>
          <br />
          <br />
          <span style={{ color: "#5b6b80" }}>Чаевые сегодня</span>{" "}
          <span style={{ color: "#15803d", fontFamily: "JetBrains Mono, monospace" }}>+800 ₸</span>
          <br />
          <span style={{ color: "#5b6b80" }}>Смена</span> Зал · 11:00–23:00
          {ts("11:07")}
        </Bubble>
        <BackBtn />
      </div>
    ),
    stoplist: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <span style={{ color: "#c62828", fontWeight: 700 }}>🚫 Стоп-лист · сегодня</span>
          <br />
          <br />
          {["Тартар из лосося", "Салат буррата", "Каре ягнёнка", "Сорбет манго"].map((i) => (
            <span key={i} style={{ display: "block" }}>
              <span style={{ color: "#c62828" }}>✕</span> {i}
              <br />
            </span>
          ))}
          <span style={{ color: "#8a94a6", fontSize: 11 }}>Обновлено 14:32</span>
          {ts("11:08")}
        </Bubble>
        <BackBtn />
      </div>
    ),
    shifts: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <span style={{ color: "#4338ca", fontWeight: 700 }}>📅 Ваши смены</span>
          <br />
          <br />
          {(
            [
              { d: "Пн 25", t: "11:00–23:00", tag: "сегодня" },
              { d: "Ср 27", t: "17:00–05:00", tag: "" },
              { d: "Сб 30", t: "11:00–05:00", tag: "выходной" },
            ] as const
          ).map((s) => (
            <span key={s.d} style={{ display: "flex", justifyContent: "space-between", marginBottom: 4, gap: 6 }}>
              <span style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 12 }}>{s.d}</span>
              <span style={{ fontSize: 12 }}>{s.t}</span>
              {s.tag ? (
                <span
                  style={{
                    fontSize: 10,
                    padding: "0 6px",
                    borderRadius: 4,
                    background: s.tag === "сегодня" ? "#dcfce7" : "#eef2ff",
                    color: s.tag === "сегодня" ? "#15803d" : "#4338ca",
                  }}
                >
                  {s.tag}
                </span>
              ) : null}
            </span>
          ))}
          <br />
          <span style={{ color: "#5b6b80", fontSize: 11 }}>Следующая смена: завтра 17:00</span>
          {ts("11:09")}
        </Bubble>
        <BackBtn />
      </div>
    ),
    sales: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <span style={{ color: "#15803d", fontWeight: 700 }}>📊 Продажи · сегодня</span>
          <br />
          <br />
          {(
            [
              ["Выручка", "312 400 ₸"],
              ["Гостей", "47"],
              ["Средний чек", "6 647 ₸"],
            ] as const
          ).map(([k, v]) => (
            <span key={k} style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <span style={{ color: "#5b6b80" }}>{k}</span>
              <span style={{ fontFamily: "JetBrains Mono, monospace", fontWeight: 600 }}>{v}</span>
            </span>
          ))}
          <span style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "#5b6b80" }}>к вчера</span>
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
          <span style={{ color: "#b45309", fontWeight: 700 }}>📚 База знаний</span>
          <br />
          <br />
          {["🍷 Винная карта", "📋 Чек-лист открытия", "🔚 Закрытие смены", "🎁 Правила лояльности", "⚠️ Аллергены"].map(
            (i) => (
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
            ),
          )}
          {ts("11:11")}
        </Bubble>
        <BackBtn />
      </div>
    ),
    endofday: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <span style={{ color: "#c2410c", fontWeight: 700 }}>🔚 Закрытие смены</span>
          <br />
          <br />
          {(
            [
              { done: true, l: "Касса закрыта" },
              { done: true, l: "Столы приведены в порядок" },
              { done: false, l: "Чек-лист подписан" },
              { done: false, l: "Пересменка записана" },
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
            <span style={{ fontWeight: 700, fontSize: 13 }}>Стол №4 — постоянный гость</span>
          </div>
          <div style={{ borderRadius: 10, overflow: "hidden", marginBottom: 8, position: "relative", height: 110 }}>
            <img
              src="https://images.unsplash.com/photo-1556157382-97eda2d62296?w=400&h=240&fit=crop&auto=format"
              alt="Гость"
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
              постоянный
            </span>
          </div>
          <span style={{ color: "#4a5568", display: "block", marginBottom: 4 }}>12-й визит · Dry Martini без украшения</span>
          <span style={{ color: "#4338ca" }}>💎 4 200 бонусов</span>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
            <span style={{ color: "#15803d", fontSize: 11 }}>✓ Гость распознан</span>
            <span style={{ color: "#b45309", fontSize: 11 }}>⚡ 0,8 сек</span>
          </div>
          {ts("09:41")}
        </Bubble>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5, marginTop: 6 }}>
          <Btn label="💰 Баланс" onClick={() => onNav("balance")} />
          <Btn label="🚫 Стоп-лист" onClick={() => onNav("stoplist")} />
          <Btn label="📅 Смены" onClick={() => onNav("shifts")} />
          <Btn label="← Меню" onClick={() => onNav("menu")} />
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
                  <span style={{ fontSize: 11, color: "#15803d" }}>в сети</span>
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
                  сегодня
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
        Нажимайте кнопки внутри телефона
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
  const cols = ["A", "B", "C", "D", "E", "F", "G"]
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
              Справочник сотрудников
            </td>
          </tr>
          <tr>
            <RowNum n={2} />
            <td colSpan={7} style={cellStyle({ color: "#4a5568", fontSize: 12 })}>
              Один сотрудник — одна строка. Уровень, отдел и роль выбираются из списков.
            </td>
          </tr>
          <tr>
            <RowNum n={3} />
            {["Уровень *", "Отдел *", "Должность *", "Имя *", "Будни, ₸", "Выходные, ₸", "Код"].map((h) => (
              <td key={h} style={cellStyle({ fontWeight: 700, background: "#f1f3f4", borderBottom: "2px solid #c5cdd8" })}>
                {h}
              </td>
            ))}
          </tr>
          {STAFF.map((s, i) => (
            <tr key={s.code} style={{ background: i % 2 === 0 ? "#fff" : "#f8fafc" }}>
              <RowNum n={i + 4} />
              <td style={cellStyle({ background: "#fff8e1" })}>{s.level}</td>
              <td style={cellStyle({ background: "#fff8e1" })}>{s.dept}</td>
              <td style={cellStyle({ background: "#fff8e1" })}>{s.role}</td>
              <td style={cellStyle({ fontWeight: 600 })}>{s.name}</td>
              <td style={cellStyle({ textAlign: "right", fontFamily: "JetBrains Mono, monospace" })}>
                {s.wd > 0 ? s.wd.toLocaleString("ru-RU") : ""}
              </td>
              <td style={cellStyle({ textAlign: "right", fontFamily: "JetBrains Mono, monospace" })}>
                {s.we > 0 ? s.we.toLocaleString("ru-RU") : ""}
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
              Сотрудник
            </th>
            {SCHED_DAYS.map((d, i) => (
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
                <div>{d.short}</div>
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
  const sheetTabs: { id: SheetTab; label: string }[] = [
    { id: "directory", label: "Справочник" },
    { id: "schedule", label: "График смен" },
  ]

  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <span style={{ fontSize: 15 }}>📊</span>
        <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.04em", color: "#4a5568" }}>
          Google Таблицы · настройка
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
          <span style={{ fontSize: 14, fontWeight: 700, color: "#1c2430" }}>HostAI · Конфигурация</span>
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
            Доступ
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
          <span style={{ color: "#4a5568" }}>{tab === "directory" ? "Справочник сотрудников" : "График смен · Зал"}</span>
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
          {sheetTabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                padding: "8px 16px",
                fontSize: 13,
                cursor: "pointer",
                border: "none",
                borderTop: tab === t.id ? "2px solid #0f9d58" : "2px solid transparent",
                color: tab === t.id ? "#0f9d58" : "#4a5568",
                fontWeight: tab === t.id ? 700 : 500,
                background: tab === t.id ? "#e6f4ea" : "transparent",
                whiteSpace: "nowrap",
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <p style={{ margin: "10px 0 0", fontSize: 13, color: "#4a5568", lineHeight: 1.5 }}>
        Изменения в листах «Справочник» и «График смен» попадают в бота без кода.
      </p>
    </div>
  )
}

function PushColumn({ onSimulate }: { onSimulate: (type: Exclude<PushType, null>) => void }) {
  const items: {
    type: Exclude<PushType, null>
    icon: string
    title: string
    desc: string
    color: string
    btn: string
  }[] = [
    {
      type: "guest",
      icon: "👤",
      title: "Гость у входа",
              desc: "Камера узнаёт постоянного гостя.",
      color: "#0b7dba",
      btn: "Отправить пуш",
    },
    {
      type: "shift-open",
      icon: "⏰",
      title: "Открытие смены",
              desc: "Напоминание за 30 минут до смены.",
      color: "#b45309",
      btn: "Отправить пуш",
    },
    {
      type: "checklist",
      icon: "📋",
      title: "Чек-лист не закрыт",
              desc: "Если закрытие не сдано до 00:30.",
      color: "#c2410c",
      btn: "Отправить пуш",
    },
  ]

  return (
    <div id="push-demo">
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
        <span style={{ fontSize: 13 }}>🔔</span>
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.04em", color: "#5b6b80" }}>
          Примеры пушей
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
              🔔 {item.btn}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function App() {
  const [botScreen, setBotScreen] = useState<BotScreen>("menu")
  const [sheetTab, setSheetTab] = useState<SheetTab>("directory")
  const [push, setPush] = useState<PushType>(null)
  const [pushKey, setPushKey] = useState(0)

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
      ? { emoji: "🎩", role: "Хостес", zone: "Вход" }
      : botScreen === "sales"
        ? { emoji: "👔", role: "Менеджер", zone: "Все зоны" }
        : { emoji: "🧑‍🍳", role: "Официант", zone: "Зал" }

  return (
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
          borderBottom: "1px solid #e2e8f0",
          padding: "12px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "#fff",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: "linear-gradient(135deg,#2AABEE,#1a8cd8)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
            }}
          >
            🤖
          </div>
          <div>
            <p style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#1c2430" }}>HostAI</p>
            <p style={{ margin: 0, fontSize: 12, color: "#5b6b80" }}>Демо Telegram-бота для ресторана</p>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#22c55e", animation: "pulse 2s infinite" }} />
          <span style={{ fontSize: 12, color: "#15803d", fontWeight: 700 }}>Живое демо</span>
        </div>
      </header>

      <div style={{ padding: "18px 24px 8px", maxWidth: 1320, margin: "0 auto" }}>
        <h1 style={{ margin: "0 0 6px", fontSize: "clamp(22px, 3vw, 30px)", fontWeight: 800, lineHeight: 1.25, color: "#1c2430" }}>
          Один бот для всех ролей.{" "}
          <span style={{ color: "#0b7dba" }}>Настраивается из таблицы.</span>
        </h1>
        <p style={{ margin: 0, fontSize: 15, color: "#3d4a5c", maxWidth: 760, lineHeight: 1.55 }}>
          Сотрудники получают в Telegram смены, баланс, стоп-лист и уведомления о гостях. Руководитель всё ведёт в Google
          Таблицах — без кода и обучения.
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
            <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.04em", color: "#4a5568" }}>✈️ Telegram-бот</span>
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
  )
}
