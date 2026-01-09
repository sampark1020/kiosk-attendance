"use client";

import { useEffect, useMemo, useState } from "react";

const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyfwITP02Tm1zGtk1Mx0dVifA6bZvayRE0tOjJNg8nzCM3j14PXu0UO_k61dEPrU7M1/exec"; 
// ⚠️ GET(listStudents, getSchedule)은 여기 URL 사용
// 예: https://script.google.com/macros/s/XXXX/exec

type Groups = Record<string, string[]>;
type ClassItem = { class_time: string; class_name: string; day_of_week: string };

function getTodayLabel() {
  const d = new Date();
  const map = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return map[d.getDay()];
}

function formatTimeToHMMA(value: string) {
  const s = String(value ?? "").trim();

  // "16:00" 같은 형태
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (m) {
    const h = Number(m[1]);
    const min = Number(m[2]);
    const d = new Date();
    d.setHours(h, min, 0, 0);
    return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }

  // "Sat Dec 30 1899 16:00:00 GMT-0500 ..." 같은 Date 문자열
  const d2 = new Date(s);
  if (!isNaN(d2.getTime())) {
    return d2.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }

  return s;
}

function formatClassLine(dow: string, classTime: string) {
  return `${dow}, ${formatTimeToHMMA(classTime)}`;
}

export default function Kiosk() {
  const [groups, setGroups] = useState<Groups>({});
  const [initial, setInitial] = useState<string>("A");
  const [students, setStudents] = useState<string[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<string>("");
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [message, setMessage] = useState<string>("");

  const initials = useMemo(() => {
    const base = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
    const extra = Object.keys(groups).filter((k) => !base.includes(k)).sort();
    return [...base, ...extra];
  }, [groups]);

  // 학생 목록 불러오기
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${SCRIPT_URL}?action=listStudentsToday`, { cache: "no-store" });
        const data = await res.json();
        if (data.ok) setGroups(data.groups || {});
        else setMessage(`오류: ${data.error}`);
      } catch (e: any) {
        setMessage(`API 연결 실패(listStudents): ${String(e)}`);
      }
    })();
  }, []);

  // 알파벳 선택 시 학생 리스트 갱신
  useEffect(() => {
    const list = groups[initial] || [];
    setStudents(list);
    setSelectedStudent("");
    setClasses([]);
  }, [groups, initial]);

  // 학생 선택 → 오늘 수업 불러오기
  async function loadSchedule(studentName: string) {
    setSelectedStudent(studentName);
    setMessage("");
    try {
      const res = await fetch(
        `${SCRIPT_URL}?action=getSchedule&student_name=${encodeURIComponent(studentName)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (data.ok) setClasses(data.classes || []);
      else setMessage(`오류: ${data.error}`);
    } catch (e: any) {
      setMessage(`API 연결 실패(getSchedule): ${String(e)}`);
    }
  }

  // 출석 체크 → 브라우저에서 Apps Script로 POST 직접 보내면 CORS로 실패할 수 있어서
  // Next.js API(/api/checkin)가 대신 POST 해주는 방식(프록시)
  async function checkIn(item: ClassItem) {
    setMessage("");
    const body = {
      action: "checkIn",
      student_name: selectedStudent,
      class_time: item.class_time,
      class_name: item.class_name,
      day_of_week: item.day_of_week,
    };

    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      if (data.ok) {
        setMessage(`✅ ${data.student_name} - ${formatClassLine(item.day_of_week, item.class_time)} · ${item.class_name} (${data.status})`);
        // 2초 후 메시지 제거(원하면 더 길게)
        setTimeout(() => setMessage(""), 2000);
      } else {
        setMessage(`오류: ${data.error}`);
      }
    } catch (e: any) {
      setMessage(`Fail to check attendance: ${String(e)}`);
    }
  }

  const today = getTodayLabel();

  return (
    <div style={{ padding: 20, fontFamily: "system-ui", maxWidth: 1100, margin: "0 auto", color: "#000000" }}>
      <h1 style={{ fontSize: 28, marginBottom: 8 }}>Attendance Check</h1>
      <div style={{ opacity: 0.8, marginBottom: 16 }}>Today: {today}</div>

      {message && (
        <div style={{ padding: 12, border: "1px solid rgba(255,255,255,0.18)", borderRadius: 12, marginBottom: 16, fontSize: 18 }}>
          {message}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        {/* Left: A-Z + Students */}
        <div style={{ border: "1px solid rgba(255,255,255,0.12)", borderRadius: 16, padding: 16 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
            {initials.map((ch) => (
              <button
                key={ch}
                onClick={() => setInitial(ch)}
                style={{
                  padding: "10px 12px",
                  borderRadius: 12,
                  border: "1px solid rgba(255,255,255,0.18)",
                  background: ch === initial ? "#ffffff" : "rgba(0, 0, 0, 0)",
                  color: ch === initial ? "#000000" : "#000000",
                  fontWeight: 900,
                  minWidth: 44,
                  cursor: "pointer",
                }}
              >
                {ch}
              </button>
            ))}
          </div>

          <div style={{ fontWeight: 800, marginBottom: 8 }}>Student List ({initial})</div>

          <div
            style={{
              maxHeight: 520,
              overflow: "auto",
              border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: 12,
              background: "rgba(255,255,255,0.04)",
            }}
          >
            {students.length === 0 && <div style={{ padding: 12, opacity: 0.8 }}>해당 그룹 학생이 없습니다.</div>}

            {students.map((name) => (
              <button
                key={name}
                onClick={() => loadSchedule(name)}
                style={{
                  width: "100%",
                  textAlign: "left",
                  padding: 12,
                  border: "none",
                  borderBottom: "1px solid rgba(255, 255, 255, 0.15)",
                  background: "rgba(0,0,0,0)",      // ✅ 항상 동일
                  color: "#000000",                  // ✅ 처음부터 진하게
                  cursor: "pointer",
                  fontSize: 22,
                  fontWeight: 100,
                  letterSpacing: "0.3px",
                  textShadow: "0 1px 2px rgba(0,0,0,0.7)",
                }}
              >
                {name}
              </button>
            ))}
          </div>

          <div style={{ marginTop: 10, opacity: 0.7, fontSize: 13 }}>
            * If you are 15 minutes late, you are considered late
          </div>
        </div>

        {/* Right: Today's classes */}
        <div style={{ border: "1px solid rgba(255,255,255,0.12)", borderRadius: 16, padding: 16 }}>
          <div style={{ fontWeight: 900, fontSize: 20, marginBottom: 10 }}>
            {selectedStudent ? `${selectedStudent} - Todays Class` : "Click on your Last Name"}
          </div>

          {selectedStudent && classes.length === 0 && (
            <div style={{ padding: 12, opacity: 0.8 }}>No Class Today !.</div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {classes.map((c, idx) => (
              <div
                key={`${c.class_time}-${c.class_name}-${idx}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: 14,
                  borderRadius: 14,
                  border: "1px solid rgba(255,255,255,0.14)",
                }}
              >
                <div>
                  <div style={{ fontSize: 18, fontWeight: 900 }}>
                    {formatClassLine(c.day_of_week, c.class_time)} · {c.class_name}
                  </div>
                  <div style={{ opacity: 0.75 }}>{c.day_of_week}</div>
                </div>

                <button
                  onClick={() => checkIn(c)}
                  disabled={!selectedStudent}
                  style={{
                    padding: "12px 16px",
                    borderRadius: 14,
                    border: "1px solid rgba(0, 0, 0, 0.18)",
                    background: "#fff",
                    color: "#000",
                    fontWeight: 900,
                    fontSize: 16,
                  }}
                >
                  Check
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
