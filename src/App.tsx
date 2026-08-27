import React, { useState, useEffect, useCallback, useRef } from "react"

// ─── Types ─────────────────────────────────────────────────────────────────
type SheetTab = "setup" | "directory" | "schedule"
type BotScreen = "menu" | "balance" | "stoplist" | "shifts" | "sales" | "knowledge" | "endofday" | "guest"
type PushType = "guest" | "shift-open" | "checklist" | null

// ─── Data ───────────────────────────────────────────────────────────────────
const STAFF = [
  { level: "Director",      dept: "Administration", role: "Administrator", name: "Tanat",    wd: 16500, we: 16500 },
  { level: "Manager",       dept: "Administration", role: "Administrator", name: "Almaz",    wd: 15500, we: 15500 },
  { level: "Senior Staff",  dept: "Hostess",        role: "Hostess",       name: "Akerke",   wd: 14500, we: 14500 },
  { level: "Staff",         dept: "Hostess",        role: "Hostess",       name: "Nuramina", wd: 12000, we: 12000 },
  { level: "Staff",         dept: "Hostess",        role: "Hostess",       name: "Kunimay",  wd: 12000, we: 12000 },
  { level: "Staff",         dept: "Hall",           role: "Waiter",        name: "Olzhas",   wd: 2000,  we: 2000  },
  { level: "Staff",         dept: "Hall",           role: "Waiter",        name: "Aybar",    wd: 2000,  we: 2000  },
  { level: "Staff",         dept: "Hall",           role: "Waiter",        name: "Alena",    wd: 2000,  we: 2000  },
  { level: "Staff",         dept: "Hall",           role: "Waiter",        name: "Katya",    wd: 2000,  we: 2000  },
  { level: "Staff",         dept: "Hall",           role: "Waiter",        name: "Dana",     wd: 2000,  we: 2000  },
  { level: "Senior Staff",  dept: "Bar",            role: "Bartender",     name: "Sanya",    wd: 8000,  we: 8000  },
  { level: "Staff",         dept: "Bar",            role: "Bartender",     name: "Ruslan",   wd: 9000,  we: 9000  },
  { level: "Senior Staff",  dept: "Hookah",         role: "KM",            name: "Altay",    wd: 14500, we: 14500 },
  { level: "Staff",         dept: "Hookah",         role: "KM",            name: "Tima",     wd: 12000, we: 12000 },
  { level: "Staff",         dept: "Kitchen",        role: "Cook",          name: "Max",      wd: 0,     we: 0     },
]

// Schedule day headers matching image 5
const SCHED_DAYS = [
  { short: "Tue", num: "25" }, { short: "Wed", num: "26" }, { short: "Thu", num: "27" },
  { short: "Fri", num: "28" }, { short: "Sat", num: "29" }, { short: "Sun", num: "30" },
  { short: "Mon", num: "31" }, { short: "Tue", num: "1"  }, { short: "Wed", num: "2"  },
  { short: "Thu", num: "3"  }, { short: "Fri", num: "4"  }, { short: "Sat", num: "5"  },
  { short: "Sun", num: "6"  }, { short: "Mon", num: "7"  },
]

const SCHEDULE = [
  { name: "Olzhas", s: ["","","","","","","","11–2","","","","","",""]  },
  { name: "Aybar",  s: ["","","","","","","","","","","11–5","","",""]  },
  { name: "Alena",  s: ["","","","","","11–2","","","","","","","",""]  },
  { name: "Katya",  s: ["","","11–23","","","","","","","","","","",""] },
  { name: "Dana",   s: ["","","","","","","","","17–5","","","","",""]  },
  { name: "China",  s: ["","","","16–4","","","","","","","","","",""]  },
  { name: "Maks",   s: ["","","","","","","","","","","","","",""]      },
  { name: "Dimash", s: ["","","","","","","","","","17–5","","","",""]  },
  { name: "Haydar", s: ["","","","","","","11–2","","","","","","",""]  },
]

// ─── Push Notification Toast ────────────────────────────────────────────────
function PushToast({ type, onDone }: { type: PushType; onDone: () => void }) {
  const [exit, setExit] = useState(false)
  const close = useCallback(() => { setExit(true); setTimeout(onDone, 350) }, [onDone])
  useEffect(() => { const t = setTimeout(close, 5500); return () => clearTimeout(t) }, [close])
  if (!type) return null

  const data = {
    "guest":      { body: "Table №4 — returning guest: James M." },
    "shift-open": { body: "⏰ Shift in 30 min. Open your checklist now." },
    "checklist":  { body: "📋 End-of-day checklist not closed. Deadline: 00:30" },
  }[type]

  return (
    <div
      onClick={close}
      className="cursor-pointer"
      style={{
        position: "fixed", top: 16, left: "50%", transform: "translateX(-50%)",
        zIndex: 1000, width: 320,
        animation: exit ? "toastOut .35s ease forwards" : "toastIn .4s cubic-bezier(.16,1,.3,1) forwards",
      }}
    >
      <div style={{
        background: "rgba(22,22,26,0.97)", backdropFilter: "blur(24px)",
        border: "1px solid rgba(255,255,255,0.1)", borderRadius: 16, padding: "12px 16px",
        boxShadow: "0 8px 40px rgba(0,0,0,0.6)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: "#0088cc", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}>✈️</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: "#fff" }}>HoReCa Bot</p>
            <p style={{ margin: 0, fontSize: 12, color: "rgba(255,255,255,0.65)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{data.body}</p>
          </div>
          <span style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", flexShrink: 0 }}>now</span>
        </div>
      </div>
    </div>
  )
}

// ─── Telegram Phone ──────────────────────────────────────────────────────────
function TelegramPhone({ screen, onNav }: { screen: BotScreen; onNav: (s: BotScreen) => void }) {
  const tgBg = "#0e1e30"
  const bubbleBg = "#182533"
  const textMain = "#e8f4ff"
  const textMuted = "#5b7f9e"
  const accent = "#4e9eff"

  const Bubble = ({ children }: { children: React.ReactNode }) => (
    <div style={{ display: "flex", gap: 8, marginBottom: 6 }}>
      <div style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg,#0088cc,#005599)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, flexShrink: 0, marginTop: 2 }}>🤖</div>
      <div style={{ background: bubbleBg, borderRadius: "18px 18px 18px 4px", padding: "10px 12px", maxWidth: 218, fontSize: 12.5, color: textMain, lineHeight: 1.5 }}>
        {children}
      </div>
    </div>
  )

  const Btn = ({ label, onClick }: { label: string; onClick?: () => void }) => (
    <button onClick={onClick} style={{
      background: "#1e3a52", border: "1px solid #2a5070", borderRadius: 6,
      color: "#b8d4ea", fontSize: 12, padding: "7px 6px", cursor: "pointer",
      textAlign: "center", width: "100%", transition: "background .15s",
    }}
      onMouseEnter={e => (e.currentTarget.style.background = "#254a6a")}
      onMouseLeave={e => (e.currentTarget.style.background = "#1e3a52")}
    >{label}</button>
  )

  const BackBtn = () => (
    <div style={{ marginTop: 6 }}>
      <Btn label="← Back to menu" onClick={() => onNav("menu")} />
    </div>
  )

  const ts = (t: string) => <span style={{ fontSize: 10, color: textMuted, float: "right", marginTop: 4, marginLeft: 8 }}>{t} ✓✓</span>

  const screens: Record<BotScreen, React.ReactNode> = {
    menu: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          Hello, Alex! 👋<br />
          I'm your shift assistant.<br />
          <span style={{ color: "#8ab4d4" }}>Zone:</span> <b>Hall</b> · <span style={{ color: "#8ab4d4" }}>Role:</span> <b>Waiter</b><br />
          What would you like?
          {ts("11:04")}
        </Bubble>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, marginTop: 4 }}>
          {[["💰 Balance","balance"],["🚫 Stop-list","stoplist"],["📊 Sales","sales"],["🎁 Loyalty","menu"],["📅 Shifts","shifts"],["📚 Knowledge","knowledge"],["📝 Shift Request","menu"],["🔚 End of Day","endofday"]]
            .map(([label, target]) => <Btn key={label} label={label} onClick={() => onNav(target as BotScreen)} />)}
        </div>
      </div>
    ),
    balance: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <span style={{ color: "#4fc3f7", fontWeight: 600 }}>💰 Your Balance</span><br /><br />
          <span style={{ color: "#94a3b8" }}>Today</span><br />
          <span style={{ fontFamily: "monospace", fontSize: 13, fontWeight: 700 }}>3,200 ₸</span><br /><br />
          <span style={{ color: "#94a3b8" }}>This week</span><br />
          <span style={{ fontFamily: "monospace", fontSize: 13 }}>18,500 ₸</span><br /><br />
          <span style={{ color: "#94a3b8" }}>Tips today</span> <span style={{ color: "#4ade80", fontFamily: "monospace" }}>+800 ₸</span><br />
          <span style={{ color: "#94a3b8" }}>Shift</span> Hall · 11:00–23:00
          {ts("11:07")}
        </Bubble>
        <BackBtn />
      </div>
    ),
    stoplist: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <span style={{ color: "#f87171", fontWeight: 600 }}>🚫 Stop-list · Today</span><br /><br />
          {["Salmon tartare","Burrata salad","Lamb rack","Mango sorbet"].map(i => (
            <span key={i} style={{ display: "block" }}><span style={{ color: "#f87171" }}>✕</span> {i}<br /></span>
          ))}
          <span style={{ color: "#5b7f9e", fontSize: 10 }}>Updated 14:32</span>
          {ts("11:08")}
        </Bubble>
        <BackBtn />
      </div>
    ),
    shifts: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <span style={{ color: "#818cf8", fontWeight: 600 }}>📅 Your Shifts</span><br /><br />
          {[{d:"Mon 25",t:"11:00–23:00",tag:"today"},{d:"Wed 27",t:"17:00–05:00",tag:""},{d:"Sat 30",t:"11:00–05:00",tag:"weekend"}].map(s=>(
            <span key={s.d} style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
              <span style={{ fontFamily: "monospace", fontSize: 11 }}>{s.d}</span>
              <span style={{ fontSize: 11 }}>{s.t}</span>
              {s.tag && <span style={{ fontSize: 10, padding: "0 4px", borderRadius: 4, background: s.tag==="today"?"#1a3a1a":"#1a1a3a", color: s.tag==="today"?"#4ade80":"#818cf8" }}>{s.tag}</span>}
            </span>
          ))}
          <br /><span style={{ color: "#5b7f9e", fontSize: 10 }}>Next shift: tomorrow 17:00</span>
          {ts("11:09")}
        </Bubble>
        <BackBtn />
      </div>
    ),
    sales: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <span style={{ color: "#34d399", fontWeight: 600 }}>📊 Sales · Today</span><br /><br />
          {[["Revenue","312,400 ₸"],["Covers","47"],["Avg. check","6,647 ₸"]].map(([k,v])=>(
            <span key={k} style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
              <span style={{ color: "#94a3b8" }}>{k}</span>
              <span style={{ fontFamily: "monospace", fontWeight: 600 }}>{v}</span>
            </span>
          ))}
          <span style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "#94a3b8" }}>vs yesterday</span>
            <span style={{ color: "#4ade80" }}>+14%</span>
          </span>
          {ts("11:10")}
        </Bubble>
        <BackBtn />
      </div>
    ),
    knowledge: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <span style={{ color: "#fbbf24", fontWeight: 600 }}>📚 Knowledge Base</span><br /><br />
          {["🍷 Wine & beverages guide","📋 Opening checklist","🔚 Closing procedure","🎁 Loyalty program rules","⚠️ Allergy protocol"].map(i=>(
            <span key={i} style={{ display: "block", marginBottom: 4, borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: 3 }}>{i}</span>
          ))}
          {ts("11:11")}
        </Bubble>
        <BackBtn />
      </div>
    ),
    endofday: (
      <div style={{ animation: "msgIn .25s ease" }}>
        <Bubble>
          <span style={{ color: "#f97316", fontWeight: 600 }}>🔚 End of Day</span><br /><br />
          {[{done:true,l:"Cash register closed"},{done:true,l:"Tables reset"},{done:false,l:"Checklist signed"},{done:false,l:"Handover note"}].map(i=>(
            <span key={i.l} style={{ display: "flex", gap: 6, marginBottom: 4 }}>
              <span style={{ color: i.done ? "#4ade80" : "#f97316" }}>{i.done?"✓":"○"}</span>
              <span style={{ color: i.done ? "#c8e0f0" : "#f97316" }}>{i.l}</span>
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
            <span style={{ color: "#f59e0b", fontSize: 13 }}>⚠</span>
            <span style={{ fontWeight: 600, fontSize: 12 }}>Table №4 — returning guest</span>
          </div>
          <div style={{ borderRadius: 10, overflow: "hidden", marginBottom: 8, position: "relative", height: 120 }}>
            <img src="https://images.unsplash.com/photo-1556157382-97eda2d62296?w=400&h=240&fit=crop&auto=format" alt="Guest" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: 64, height: 80, border: "2px solid #4e9eff", borderRadius: 4, boxShadow: "0 0 16px rgba(78,158,255,0.6)" }} />
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <span style={{ fontWeight: 700, fontSize: 13 }}>James M.</span>
            <span style={{ fontSize: 10, padding: "1px 7px", borderRadius: 10, background: "#1a3352", color: "#60a5fa" }}>Returning guest</span>
          </div>
          <span style={{ color: "#8ab4d4", display: "block", marginBottom: 4 }}>12th visit · Dry Martini, no garnish</span>
          <span style={{ color: "#818cf8" }}>💎 4,200 bonus points</span>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
            <span style={{ color: "#4ade80", fontSize: 11 }}>✓ Guest detected</span>
            <span style={{ color: "#fbbf24", fontSize: 11 }}>⚡ 0.8 sec</span>
          </div>
          {ts("09:41")}
        </Bubble>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, marginTop: 4 }}>
          <Btn label="💰 Balance" onClick={() => onNav("balance")} />
          <Btn label="🚫 Stop-list" onClick={() => onNav("stoplist")} />
          <Btn label="📅 Shifts" onClick={() => onNav("shifts")} />
          <Btn label="← Menu" onClick={() => onNav("menu")} />
        </div>
      </div>
    ),
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      {/* Label */}
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
        <span style={{ fontSize: 14 }}>✈️</span>
        <span style={{ fontSize: 10, fontFamily: "monospace", fontWeight: 600, letterSpacing: "0.12em", color: "#475569" }}>TELEGRAM BOT · DEMO</span>
      </div>
      {/* Phone frame */}
      <div style={{
        width: 272, background: "#1c1c1e",
        borderRadius: 44, border: "8px solid #38383a",
        boxShadow: "0 0 0 1px rgba(255,255,255,0.06), 0 32px 80px rgba(0,0,0,0.8)",
        overflow: "hidden",
      }}>
        {/* Status bar */}
        <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 20px 4px", background: "#0b1622", fontSize: 11, color: "#fff", fontWeight: 600 }}>
          <span>11:04</span>
          <div style={{ display: "flex", gap: 4, alignItems: "center", fontSize: 10 }}>
            <span>●●●</span><span>WiFi</span><span>🔋</span>
          </div>
        </div>
        {/* Chat header */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 14px", background: "#0b1622", borderBottom: "1px solid #1a3347" }}>
          <div style={{ width: 36, height: 36, borderRadius: "50%", background: "linear-gradient(135deg,#0088cc,#005599)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}>🤖</div>
          <div>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#e8f4ff" }}>HoReCa Bot</p>
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#4ade80", animation: "pulse 2s infinite" }} />
              <span style={{ fontSize: 10, color: "#4ade80" }}>online</span>
            </div>
          </div>
        </div>
        {/* Messages */}
        <div style={{ background: tgBg, padding: "12px 10px", minHeight: 430, maxHeight: 430, overflowY: "auto" }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}>
            <span style={{ fontSize: 10, padding: "2px 10px", borderRadius: 10, background: "rgba(255,255,255,0.07)", color: "#64748b" }}>today</span>
          </div>
          {screens[screen]}
        </div>
      </div>
      <p style={{ fontSize: 11, color: "#334155", marginTop: 10, textAlign: "center" }}>Tap buttons inside the phone to navigate</p>
    </div>
  )
}

// ─── Google Sheets ───────────────────────────────────────────────────────────
const cellStyle = (opts?: React.CSSProperties): React.CSSProperties => ({
  border: "1px solid #e2e8f0", padding: "3px 7px", fontSize: 11,
  whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
  fontFamily: "'JetBrains Mono', 'Courier New', monospace",
  color: "#202124", maxWidth: 160, ...opts,
})

const hdr = (extra?: React.CSSProperties): React.CSSProperties => ({
  ...cellStyle({ background: "#f8f9fa", color: "#80868b", textAlign: "center", fontFamily: "sans-serif", fontSize: 10, ...extra }),
})

function RowNum({ n }: { n: number }) {
  return <td style={hdr({ width: 24, padding: "3px 4px" })}>{n}</td>
}

function SetupSheet() {
  const [checked1, setChecked1] = useState(false)
  const [checked2, setChecked2] = useState(false)

  const levels = ["Director", "Manager", "Senior Staff", "Staff", "Intern"]
  const depts = ["Hall", "Kitchen", "Bar", "Hookah", "Administration", "Technical", "Karaoke", "Security", "Hostess"]
  const roles = ["Administrator", "Waiter", "Runner", "Cook", "Bartender", "KM", "Technical", "Hostess", "Security"]

  const maxRows = Math.max(levels.length, depts.length, roles.length)

  return (
    <div style={{ overflow: "auto", maxHeight: 370, background: "#fff" }}>
      <table style={{ borderCollapse: "collapse", fontSize: 11, minWidth: 600 }}>
        <thead>
          <tr>
            <th style={hdr({ width: 24 })} />
            {["A","B","C","D","E","F","G"].map((c,i) => (
              <th key={c} style={hdr({ minWidth: i===0?110:i===5?160:80 })}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {/* Row 1: Title */}
          <tr>
            <RowNum n={1} />
            <td colSpan={7} style={{ ...cellStyle({ fontWeight: 700, fontSize: 14, background: "#f0f4f0" }), borderBottom: "1px solid #e2e8f0" }}>
              1. Team Structure &amp; Shifts
            </td>
          </tr>
          {/* Row 2: Subtitle */}
          <tr>
            <RowNum n={2} />
            <td colSpan={7} style={cellStyle({ color: "#5f6368", fontSize: 10, fontFamily: "sans-serif" })}>
              Configure yellow lists of levels and departments, then add shift types. Bot roles are pre-configured.
            </td>
          </tr>
          {/* Row 3: spacer */}
          <tr><RowNum n={3} />{Array(7).fill(0).map((_,i)=><td key={i} style={cellStyle({ height: 6 })} />)}</tr>
          {/* Row 4: Column headers */}
          <tr>
            <RowNum n={4} />
            <td colSpan={2} style={cellStyle({ fontWeight: 700, background: "#f1f3f4" })}>Job Level</td>
            <td colSpan={2} style={cellStyle({ fontWeight: 700, background: "#f1f3f4" })}>Department</td>
            <td style={cellStyle({ fontWeight: 700, background: "#f1f3f4" })}>Bot Role</td>
            <td colSpan={2} style={cellStyle({ fontWeight: 700, background: "#f1f3f4" })}>Management</td>
          </tr>
          {/* Rows 5–13: data */}
          {Array.from({ length: maxRows }).map((_, i) => (
            <tr key={i}>
              <RowNum n={i + 5} />
              <td colSpan={2} style={cellStyle({ background: i < levels.length ? "#fff8e1" : "#fff" })}>{levels[i] || ""}</td>
              <td colSpan={2} style={cellStyle({ background: i < depts.length ? "#fff8e1" : "#fff" })}>{depts[i] || ""}</td>
              <td style={cellStyle()}>{roles[i] || ""}</td>
              {i === 0 && (
                <td colSpan={2} style={cellStyle()}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <span style={{ fontWeight: 700, color: "#202124", fontFamily: "sans-serif" }}>1. Build Schedule →</span>
                    <span
                      onClick={() => setChecked1(!checked1)}
                      style={{ width: 16, height: 16, border: "2px solid #0f9d58", borderRadius: 3, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", background: checked1 ? "#0f9d58" : "#fff", flexShrink: 0 }}
                    >{checked1 && <span style={{ color: "#fff", fontSize: 10, lineHeight: 1 }}>✓</span>}</span>
                  </div>
                </td>
              )}
              {i === 1 && (
                <td colSpan={2} style={cellStyle()}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <span style={{ fontWeight: 700, color: "#202124", fontFamily: "sans-serif" }}>2. Update Bot →</span>
                    <span
                      onClick={() => setChecked2(!checked2)}
                      style={{ width: 16, height: 16, border: "2px solid #1a73e8", borderRadius: 3, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", background: checked2 ? "#1a73e8" : "#fff", flexShrink: 0 }}
                    >{checked2 && <span style={{ color: "#fff", fontSize: 10, lineHeight: 1 }}>✓</span>}</span>
                  </div>
                </td>
              )}
              {i === 3 && <td colSpan={2} style={cellStyle({ color: "#5f6368", fontFamily: "sans-serif", fontSize: 10 })}>Schedule result: <span style={{ color: "#0f9d58" }}>Ready ✓</span></td>}
              {i === 4 && <td colSpan={2} style={cellStyle({ fontFamily: "sans-serif", fontSize: 10 })}>Bot result: <span style={{ color: "#d93025" }}>Error</span> · <span style={{ color: "#1a73e8", textDecoration: "underline", cursor: "pointer" }}>What to fix</span></td>}
              {i === 6 && <td colSpan={2} style={cellStyle({ fontFamily: "sans-serif", fontSize: 10 })}>Timesheet: <span style={{ color: "#1a73e8", textDecoration: "underline", cursor: "pointer" }}>Open timesheet →</span></td>}
              {![0,1,3,4,6].includes(i) && <td colSpan={2} style={cellStyle()} />}
            </tr>
          ))}
          {/* Spacer */}
          <tr><RowNum n={15} />{Array(7).fill(0).map((_,i)=><td key={i} style={cellStyle({ height: 10 })} />)}</tr>
          {/* Shift types header */}
          <tr>
            <RowNum n={18} />
            <td style={cellStyle({ fontWeight: 700, background: "#f1f3f4" })}>Shift Types</td>
            <td style={cellStyle()} />
            <td colSpan={2} style={cellStyle({ fontWeight: 700, background: "#e8f0fe", textAlign: "center" })}>Weekday Shift</td>
            <td colSpan={2} style={cellStyle({ fontWeight: 700, background: "#fce8e6", textAlign: "center" })}>Weekend Shift</td>
            <td style={cellStyle()} />
          </tr>
          <tr>
            <RowNum n={19} />
            <td style={cellStyle({ fontWeight: 700, background: "#f1f3f4" })}>Department * ↓</td>
            <td style={cellStyle()} />
            <td style={cellStyle({ fontWeight: 600, background: "#e8f0fe" })}>Start *</td>
            <td style={cellStyle({ fontWeight: 600, background: "#e8f0fe" })}>End *</td>
            <td style={cellStyle({ fontWeight: 600, background: "#fce8e6" })}>Start *</td>
            <td style={cellStyle({ fontWeight: 600, background: "#fce8e6" })}>End *</td>
            <td style={cellStyle()} />
          </tr>
          {[
            ["Hall","▾","11:00","2:00","11:00","5:00"],
            ["Hall","▾","11:00","2:00","11:00","23:00"],
            ["Hall","▾","11:00","2:00","16:00","4:00"],
            ["Hall","▾","17:00","5:00","17:00","5:00"],
            ["Security","▾","–","–","20:00","5:00"],
            ["Hookah","▾","11:00","23:00","15:00","3:00"],
            ["Hookah","▾","13:00","1:00","15:00","3:00"],
            ["Bar","▾","11:00","1:00","15:00","5:00"],
          ].map((row, ri) => (
            <tr key={ri}>
              <RowNum n={ri + 20} />
              <td style={cellStyle()}>{row[0]}</td>
              <td style={cellStyle({ color: "#5f6368" })}>{row[1]}</td>
              <td style={cellStyle({ textAlign: "right", background: "#f8f9ff" })}>{row[2]}</td>
              <td style={cellStyle({ textAlign: "right", background: "#f8f9ff" })}>{row[3]}</td>
              <td style={cellStyle({ textAlign: "right", background: "#fff8f8" })}>{row[4]}</td>
              <td style={cellStyle({ textAlign: "right", background: "#fff8f8" })}>{row[5]}</td>
              <td style={cellStyle()} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function DirectorySheet() {
  const cols = ["A","B","C","D","E","F","G","H","I"]
  return (
    <div style={{ overflow: "auto", maxHeight: 370, background: "#fff" }}>
      <table style={{ borderCollapse: "collapse", fontSize: 11, minWidth: 680 }}>
        <thead>
          <tr>
            <th style={hdr({ width: 24 })} />
            {cols.map((c,i) => <th key={c} style={hdr({ minWidth: i===0?110:i===4?80:70 })}>{c}</th>)}
          </tr>
        </thead>
        <tbody>
          <tr>
            <RowNum n={1} />
            <td colSpan={9} style={cellStyle({ fontWeight: 700, fontSize: 14, background: "#f0f4f0" })}>2. Staff for Telegram Bot</td>
          </tr>
          <tr>
            <RowNum n={2} />
            <td colSpan={9} style={cellStyle({ color: "#5f6368", fontSize: 10, fontFamily: "sans-serif" })}>One employee per row. Level, department and role are selected from the Setup tab dropdowns.</td>
          </tr>
          <tr><RowNum n={3} />{Array(9).fill(0).map((_,i)=><td key={i} style={cellStyle({ height: 6 })} />)}</tr>
          <tr>
            <RowNum n={4} />
            {["Level * ↓","Department * ↓","Role / Position * ↓","Last Name","First Name *","Phone","Weekday","Weekend","Code"].map((h,i)=>(
              <td key={i} style={cellStyle({ fontWeight: 700, background: "#f1f3f4", borderBottom: "2px solid #bbb" })}>{h}</td>
            ))}
          </tr>
          {STAFF.map((s, i) => (
            <tr key={i} style={{ background: i % 2 === 0 ? "#fff" : "#fafbfc" }}>
              <RowNum n={i + 5} />
              <td style={cellStyle({ background: "#fff8e1" })}>{s.level}</td>
              <td style={cellStyle({ background: "#fff8e1" })}>{s.dept}</td>
              <td style={cellStyle({ background: "#fff8e1" })}>{s.role}</td>
              <td style={cellStyle({ color: "#5f6368" })} />
              <td style={cellStyle({ fontWeight: 600 })}>{s.name}</td>
              <td style={cellStyle({ color: "#5f6368" })} />
              <td style={cellStyle({ textAlign: "right", fontFamily: "monospace" })}>{s.wd > 0 ? s.wd.toLocaleString() : ""}</td>
              <td style={cellStyle({ textAlign: "right", fontFamily: "monospace" })}>{s.we > 0 ? s.we.toLocaleString() : ""}</td>
              <td style={cellStyle({ color: "#94a3b8", fontSize: 9 })}>…{Math.random().toString(36).slice(2,6)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ScheduleSheet() {
  return (
    <div style={{ overflow: "auto", maxHeight: 370, background: "#fff" }}>
      <table style={{ borderCollapse: "collapse", fontSize: 11 }}>
        <thead>
          <tr>
            <th style={hdr({ width: 24 })} />
            <th style={{ ...cellStyle({ fontWeight: 700, background: "#e8f4ec", textAlign: "center" }), minWidth: 80, position: "sticky", left: 0, zIndex: 2 }}>Employee</th>
            {SCHED_DAYS.map((d, i) => (
              <th key={i} style={{
                ...cellStyle({ background: [4,5,11,12].includes(i) ? "#fce8e6" : "#f1f3f4", textAlign: "center", fontWeight: 700, minWidth: 48 }),
                color: [4,5,11,12].includes(i) ? "#c5221f" : "#202124",
              }}>
                <div>{d.short}</div>
                <div style={{ fontWeight: 400, color: "#80868b" }}>{d.num}</div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SCHEDULE.map((row, ri) => (
            <tr key={ri} style={{ background: ri % 2 === 0 ? "#fff" : "#fafbfc" }}>
              <RowNum n={ri + 4} />
              <td style={{ ...cellStyle({ fontWeight: 700, background: "#f4f9f5", textAlign: "center" }), position: "sticky", left: 0, zIndex: 1 }}>{row.name}</td>
              {row.s.map((shift, si) => (
                <td key={si} style={cellStyle({
                  textAlign: "center", cursor: "default",
                  background: shift && [4,5,11,12].includes(si) ? "#fef2f2" : shift ? "#e8f5e9" : "#fff",
                  fontWeight: shift ? 700 : 400,
                  color: shift && [4,5,11,12].includes(si) ? "#c5221f" : shift ? "#137333" : "#e0e0e0",
                })}>
                  {shift || "·"}
                  {<span style={{ color: "#bbb", fontSize: 9 }}> ▾</span>}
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
    { id: "setup",     label: "1. Setup" },
    { id: "directory", label: "2. Directory" },
    { id: "schedule",  label: "3. Schedule · Hall" },
  ]

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
        <span style={{ fontSize: 14 }}>📊</span>
        <span style={{ fontSize: 10, fontFamily: "monospace", fontWeight: 600, letterSpacing: "0.12em", color: "#475569" }}>CONFIGURATION · GOOGLE SHEETS</span>
      </div>
      <div style={{
        borderRadius: 12, overflow: "hidden",
        border: "1px solid #dadce0",
        boxShadow: "0 2px 12px rgba(0,0,0,0.08)",
      }}>
        {/* GSheets top bar */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", background: "#f8f9fa", borderBottom: "1px solid #e0e0e0" }}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <rect width="18" height="18" rx="2" fill="#0f9d58"/>
            <rect x="4" y="4" width="4" height="4" fill="white" opacity=".9"/>
            <rect x="10" y="4" width="4" height="4" fill="white" opacity=".9"/>
            <rect x="4" y="10" width="4" height="4" fill="white" opacity=".9"/>
            <rect x="10" y="10" width="4" height="4" fill="white" opacity=".9"/>
          </svg>
          <span style={{ fontSize: 13, fontWeight: 600, color: "#3c4043", fontFamily: "sans-serif" }}>HostAI · Configuration</span>
          <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
            <button style={{ fontSize: 11, padding: "3px 10px", borderRadius: 4, border: "1px solid #dadce0", background: "#fff", color: "#3c4043", cursor: "pointer" }}>Share</button>
          </div>
        </div>
        {/* Formula bar */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 10px", background: "#fff", borderBottom: "1px solid #e8eaed", fontSize: 11 }}>
          <span style={{ color: "#80868b", minWidth: 28, fontFamily: "monospace" }}>A1</span>
          <div style={{ width: 1, height: 14, background: "#e0e0e0" }} />
          <span style={{ color: "#5f6368", fontFamily: "sans-serif", fontSize: 11 }}>
            {tab === "setup" ? "1. Team Structure & Shifts" : tab === "directory" ? "2. Staff for Telegram Bot" : "Schedule · Hall"}
          </span>
        </div>
        {/* Content */}
        {tab === "setup"     && <SetupSheet />}
        {tab === "directory" && <DirectorySheet />}
        {tab === "schedule"  && <ScheduleSheet />}
        {/* Tab bar */}
        <div style={{ display: "flex", alignItems: "center", background: "#f8f9fa", borderTop: "1px solid #e0e0e0", overflowX: "auto" }}>
          <span style={{ padding: "4px 10px", fontSize: 13, color: "#5f6368", cursor: "pointer" }}>＋</span>
          <span style={{ color: "#dadce0" }}>│</span>
          {sheetTabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              padding: "5px 14px", fontSize: 11, fontFamily: "sans-serif", cursor: "pointer", border: "none",
              borderTop: tab === t.id ? "2px solid #0f9d58" : "2px solid transparent",
              color: tab === t.id ? "#0f9d58" : "#5f6368", fontWeight: tab === t.id ? 600 : 400,
              background: tab === t.id ? "#e6f4ea" : "transparent", whiteSpace: "nowrap",
            }}>{t.label}</button>
          ))}
          {["Graph · Admin","Graph · Hall","Graph · Bar"].map(l => (
            <button key={l} style={{ padding: "5px 12px", fontSize: 11, fontFamily: "sans-serif", cursor: "pointer", border: "none", borderTop: "2px solid transparent", color: "#5f6368", background: "transparent", whiteSpace: "nowrap" }}>{l}</button>
          ))}
        </div>
      </div>
      <div style={{ marginTop: 10, padding: "10px 14px", borderRadius: 10, border: "1px solid #1e2736", background: "#0d1117", display: "flex", gap: 8, alignItems: "flex-start" }}>
        <span style={{ color: "#4ade80", fontSize: 15 }}>✓</span>
        <p style={{ margin: 0, fontSize: 11, color: "#475569", lineHeight: 1.5 }}>
          Changes in Setup, Directory, or Schedule sync to the bot via <b style={{ color: "#94a3b8" }}>2. Update Bot →</b> checkbox. No code required.
        </p>
      </div>
    </div>
  )
}

// ─── Right Info Panel ────────────────────────────────────────────────────────
function InfoPanel({ screen }: { screen: BotScreen }) {
  const ctx: Record<BotScreen, { role: string; zone: string; emoji: string; desc: string }> = {
    menu:      { role: "Waiter",    zone: "Hall",     emoji: "🧑‍🍳", desc: "Sees balance, stop-list, shifts, sales, knowledge base, and end-of-day checklist." },
    balance:   { role: "Waiter",    zone: "Hall",     emoji: "🧑‍🍳", desc: "Viewing personal shift balance and tips summary." },
    stoplist:  { role: "Waiter",    zone: "Hall",     emoji: "🧑‍🍳", desc: "Viewing today's kitchen stop-list for informed table service." },
    shifts:    { role: "Waiter",    zone: "Hall",     emoji: "🧑‍🍳", desc: "Viewing weekly shift schedule pulled from Google Sheets." },
    sales:     { role: "Manager",   zone: "All",      emoji: "👔",   desc: "Viewing revenue, covers, and average check vs. prior day." },
    knowledge: { role: "Waiter",    zone: "Hall",     emoji: "🧑‍🍳", desc: "Accessing training articles and operating procedures." },
    endofday:  { role: "Waiter",    zone: "Hall",     emoji: "🧑‍🍳", desc: "Completing end-of-day closing checklist items." },
    guest:     { role: "Hostess",   zone: "Entrance", emoji: "🎩",   desc: "Guest detected at entrance. Face recognition in 0.8 sec via camera feed." },
  }
  const c = ctx[screen]

  const systems = [
    { name: "Telegram Bot",  on: true  },
    { name: "Google Sheets", on: true  },
    { name: "Backend API",   on: true  },
    { name: "iiko Cloud POS",on: false },
    { name: "iiko Loyalty",  on: false },
  ]

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {/* Active Systems */}
      <div style={{ borderRadius: 12, padding: "14px 16px", background: "#101622", border: "1px solid #1e2736" }}>
        <p style={{ margin: "0 0 10px", fontSize: 9, fontFamily: "monospace", fontWeight: 700, letterSpacing: "0.15em", color: "#4e9eff" }}>ACTIVE SYSTEMS</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {systems.map(s => (
            <div key={s.name} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 7, height: 7, borderRadius: "50%", background: s.on ? "#4ade80" : "#374151", flexShrink: 0 }} />
              <span style={{ fontSize: 11, color: s.on ? "#e2e8f0" : "#374151" }}>{s.name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Current Role */}
      <div style={{ borderRadius: 12, padding: "14px 16px", background: "#101622", border: "1px solid rgba(245,158,11,0.25)" }}>
        <p style={{ margin: "0 0 10px", fontSize: 9, fontFamily: "monospace", fontWeight: 700, letterSpacing: "0.15em", color: "#f59e0b" }}>CURRENT ROLE</p>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <span style={{ fontSize: 24 }}>{c.emoji}</span>
          <div>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#f59e0b" }}>{c.role}</p>
            <p style={{ margin: 0, fontSize: 11, color: "#6b7280" }}>{c.zone}</p>
          </div>
        </div>
        <p style={{ margin: 0, fontSize: 11, color: "#94a3b8", lineHeight: 1.55 }}>{c.desc}</p>
      </div>

      {/* API labels */}
      <div style={{ borderRadius: 12, padding: "12px 14px", background: "#0a0e16", border: "1px solid #131a24" }}>
        <p style={{ margin: "0 0 6px", fontSize: 9, fontFamily: "monospace", color: "#1e2d3d", letterSpacing: "0.1em" }}>DATA SOURCES</p>
        {["Google Sheets API v4","Telegram Bot API","iiko Cloud API","iiko Card API"].map(s => (
          <p key={s} style={{ margin: "2px 0", fontSize: 10, fontFamily: "monospace", color: "#1e3a52" }}>{s}</p>
        ))}
      </div>
    </div>
  )
}

// ─── Push Demo Cards ─────────────────────────────────────────────────────────
function PushCard({
  icon, title, desc, color, children, onSimulate,
}: {
  icon: string; title: string; desc: string; color: string;
  children: React.ReactNode; onSimulate: () => void
}) {
  return (
    <div style={{ borderRadius: 20, padding: "20px", background: "#101622", border: "1px solid #1e2736", display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <div style={{ width: 40, height: 40, borderRadius: 12, background: color + "22", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>{icon}</div>
        <div>
          <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#e2e8f0" }}>{title}</p>
          <p style={{ margin: "3px 0 0", fontSize: 11, color: "#475569", lineHeight: 1.5 }}>{desc}</p>
        </div>
      </div>
      {children}
      <button
        onClick={onSimulate}
        style={{
          display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
          borderRadius: 12, padding: "11px", border: `1px solid ${color}44`,
          background: color + "18", color, fontWeight: 700, fontSize: 13, cursor: "pointer",
          transition: "background .15s",
        }}
        onMouseEnter={e => (e.currentTarget.style.background = color + "30")}
        onMouseLeave={e => (e.currentTarget.style.background = color + "18")}
      >
        🔔 Simulate Push
      </button>
    </div>
  )
}

// ─── App Root ────────────────────────────────────────────────────────────────
export default function App() {
  const [botScreen, setBotScreen] = useState<BotScreen>("menu")
  const [sheetTab, setSheetTab]   = useState<SheetTab>("setup")
  const [push, setPush]           = useState<PushType>(null)
  const [pushKey, setPushKey]     = useState(0)

  const triggerPush = (type: PushType) => {
    setPush(null)
    setTimeout(() => { setPush(type); setPushKey(k => k + 1); if (type === "guest") setBotScreen("guest") }, 60)
  }

  return (
    <div style={{ minHeight: "100vh", background: "#0b0e15", fontFamily: "'Inter', sans-serif" }}>
      <style>{`
        @keyframes toastIn  { from{transform:translateX(-50%) translateY(-110%);opacity:0} to{transform:translateX(-50%) translateY(0);opacity:1} }
        @keyframes toastOut { from{transform:translateX(-50%) translateY(0);opacity:1} to{transform:translateX(-50%) translateY(-110%);opacity:0} }
        @keyframes msgIn    { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
        @keyframes pulse    { 0%,100%{opacity:1} 50%{opacity:0.3} }
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-thumb { background: #2d3748; border-radius: 2px; }
      `}</style>

      {push && <PushToast key={pushKey} type={push} onDone={() => setPush(null)} />}

      {/* ── Header ── */}
      <header style={{ borderBottom: "1px solid #1a2230", padding: "14px 28px", display: "flex", alignItems: "center", justifyContent: "space-between", background: "#0d1117" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg,#0088cc,#005599)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>🤖</div>
          <div>
            <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#e2e8f0" }}>HoReCa Bot</p>
            <p style={{ margin: 0, fontSize: 10, color: "#475569", fontFamily: "monospace" }}>Telegram demo · interactive mockup</p>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#4ade80", animation: "pulse 2s infinite" }} />
          <span style={{ fontSize: 11, fontFamily: "monospace", color: "#4ade80", fontWeight: 600 }}>LIVE DEMO</span>
        </div>
      </header>

      {/* ── Hero ── */}
      <div style={{ textAlign: "center", padding: "40px 20px 20px", maxWidth: 680, margin: "0 auto" }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 14px", borderRadius: 999, background: "#0088cc18", border: "1px solid #0088cc33", marginBottom: 16 }}>
          <span style={{ fontSize: 11, fontFamily: "monospace", color: "#4e9eff", fontWeight: 600 }}>Frontline Staff · Hospitality Operations</span>
        </div>
        <h1 style={{ margin: "0 0 12px", fontSize: "clamp(22px,4vw,34px)", fontWeight: 800, color: "#f1f5f9", lineHeight: 1.2 }}>
          One bot. Every role.<br />
          <span style={{ color: "#0088cc" }}>Configured from a spreadsheet.</span>
        </h1>
        <p style={{ margin: 0, fontSize: 13, color: "#475569", maxWidth: 500, margin: "0 auto", lineHeight: 1.7 }}>
          Frontline hospitality staff get role-aware Telegram messages — shifts, balances, stop-lists, guest alerts.
          Managers configure everything in Google Sheets. No code, no training required.
        </p>
      </div>

      {/* ── Three-panel demo ── */}
      <section style={{ maxWidth: 1240, margin: "32px auto 0", padding: "0 20px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 292px 224px", gap: 24, alignItems: "start" }}>
          <GoogleSheetsPanel tab={sheetTab} setTab={setSheetTab} />
          <TelegramPhone screen={botScreen} onNav={setBotScreen} />
          <InfoPanel screen={botScreen} />
        </div>
      </section>

      {/* ── Push Notification Section ── */}
      <section style={{ maxWidth: 1240, margin: "48px auto 0", padding: "0 20px 60px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 24 }}>
          <div style={{ flex: 1, height: 1, background: "#1a2230" }} />
          <span style={{ fontSize: 10, fontFamily: "monospace", fontWeight: 700, letterSpacing: "0.15em", color: "#334155" }}>PUSH NOTIFICATION DEMOS</span>
          <div style={{ flex: 1, height: 1, background: "#1a2230" }} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 16 }}>

          {/* Guest Detection */}
          <PushCard
            icon="👤" title="Guest Detection Alert" color="#4e9eff"
            desc="AI camera recognises a returning guest at the entrance. Hostess receives the full guest profile in Telegram instantly."
            onSimulate={() => triggerPush("guest")}
          >
            <div style={{ borderRadius: 12, overflow: "hidden", position: "relative", height: 150 }}>
              <img src="https://images.unsplash.com/photo-1556157382-97eda2d62296?w=600&h=300&fit=crop&auto=format" alt="Guest at restaurant" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              <div style={{ position: "absolute", inset: 0, background: "rgba(0,20,50,.45)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ width: 60, height: 76, border: "2px solid #4e9eff", borderRadius: 4, boxShadow: "0 0 20px rgba(78,158,255,.7)" }} />
              </div>
              <div style={{ position: "absolute", top: 8, left: 8, fontSize: 10, padding: "2px 8px", borderRadius: 4, background: "rgba(0,0,0,.75)", color: "#4e9eff", fontFamily: "monospace" }}>⚡ 0.8 sec · Table №4</div>
            </div>
            <div style={{ borderRadius: 12, padding: "12px 14px", background: "#0d1117", border: "1px solid #1e2736" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: "#e2e8f0" }}>James M.</span>
                <span style={{ fontSize: 10, padding: "1px 8px", borderRadius: 99, background: "#1a3352", color: "#60a5fa" }}>Returning guest</span>
              </div>
              <p style={{ margin: "0 0 4px", fontSize: 11, color: "#475569" }}>12th visit · Dry Martini, no garnish</p>
              <p style={{ margin: 0, fontSize: 12, color: "#818cf8" }}>💎 4,200 bonus points</p>
            </div>
          </PushCard>

          {/* Shift Opening */}
          <PushCard
            icon="⏰" title="Shift Opening Reminder" color="#f59e0b"
            desc="Bot reminds each staff member 30 minutes before shift start. Opening checklist is attached directly in the message."
            onSimulate={() => triggerPush("shift-open")}
          >
            <div style={{ borderRadius: 12, padding: "14px", background: "#0d1117", border: "1px solid #1e2736" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                <span style={{ fontSize: 10, fontFamily: "monospace", fontWeight: 700, color: "#f59e0b" }}>SHIFT IN 30 MIN</span>
                <span style={{ fontSize: 10, fontFamily: "monospace", color: "#334155" }}>10:30</span>
              </div>
              <p style={{ margin: "0 0 4px", fontSize: 14, fontWeight: 700, color: "#e2e8f0" }}>Hall · 11:00 – 23:00</p>
              <p style={{ margin: "0 0 12px", fontSize: 11, color: "#475569" }}>Open your shift and complete the opening checklist before service starts.</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                {["Mise-en-place check","Menu & stop-list review","POS station ready","Floor layout confirmed"].map(item => (
                  <div key={item} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: "#94a3b8" }}>
                    <span style={{ color: "#374151" }}>○</span>{item}
                  </div>
                ))}
              </div>
            </div>
          </PushCard>

          {/* Checklist Closure */}
          <PushCard
            icon="📋" title="Checklist Closure Reminder" color="#f87171"
            desc="End-of-day checklist not closed before deadline. Bot escalates to the responsible staff member automatically."
            onSimulate={() => triggerPush("checklist")}
          >
            <div style={{ borderRadius: 12, padding: "14px", background: "#0d1117", border: "1px solid #1e2736" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                <span style={{ fontSize: 10, fontFamily: "monospace", fontWeight: 700, color: "#f87171" }}>DEADLINE: 00:30</span>
                <span style={{ fontSize: 10, fontFamily: "monospace", color: "#334155" }}>23:52</span>
              </div>
              <p style={{ margin: "0 0 4px", fontSize: 14, fontWeight: 700, color: "#e2e8f0" }}>End-of-Day Checklist</p>
              <p style={{ margin: "0 0 12px", fontSize: 11, color: "#475569" }}>2 items pending. Checklist must be closed before 00:30.</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {[{done:true,l:"Cash register closed"},{done:true,l:"Tables reset"},{done:false,l:"Checklist signed"},{done:false,l:"Handover note written"}].map(i => (
                  <div key={i.l} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11 }}>
                    <span style={{ color: i.done ? "#4ade80" : "#f87171", fontWeight: 700 }}>{i.done?"✓":"○"}</span>
                    <span style={{ color: i.done ? "#94a3b8" : "#f87171" }}>{i.l}</span>
                  </div>
                ))}
              </div>
            </div>
          </PushCard>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer style={{ borderTop: "1px solid #1a2230", padding: "20px 28px", textAlign: "center" }}>
        <p style={{ margin: 0, fontSize: 11, fontFamily: "monospace", color: "#1e2d3d" }}>
          HoReCa Operating Layer · Telegram Bot + Google Sheets · Product Demo · Static — deploy on GitHub Pages
        </p>
      </footer>
    </div>
  )
}
