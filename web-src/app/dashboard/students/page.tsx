"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { arDate, num } from "@/lib/format";
import { Avatar, Badge, Button, Card, EmptyState, ErrorBox, Input, Loading, PageHeader, ProgressBar, Stat } from "@/components/ui";

export default function StudentsPage() {
  const { ready, authed } = useRequireAuth(["teacher"]);
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<any>("/students");
      setStudents(res.students || []);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return students;
    return students.filter((s) => `${s.name || ""} ${s.phone || ""} ${s.grade || ""}`.includes(q));
  }, [students, query]);

  const paidCount = students.filter((s) => s.paid).length;
  const activeCount = students.filter((s) => {
    if (!s.lastSeenAt) return false;
    return Date.now() - new Date(s.lastSeenAt).getTime() < 864e5;
  }).length;
  const avgProgress = students.length
    ? Math.round(students.reduce((n, s) => n + (s.avgScore || 0), 0) / students.length)
    : 0;

  if (!ready || !authed) return <Loading />;

  return (
    <div className="stack">
      <PageHeader
        title="الطلاب"
        subtitle={`${num(students.length)} طالب مسجل · ${num(students.length - paidCount)} بانتظار الدفع`}
        actions={<Button variant="ghost" onClick={load}>تحديث</Button>}
      />

      <div className="stat-grid">
        <Stat label="إجمالي الطلاب" value={num(students.length)} hint="على السيرفر" accent />
        <Stat label="طلاب مدفوعين" value={num(paidCount)} hint="لهم اشتراك مفتوح" />
        <Stat label="نشطين آخر ٢٤ ساعة" value={num(activeCount)} hint="آخر ظهور" />
        <Stat label="متوسط الدرجات" value={`${avgProgress}%`} hint="من الامتحانات" />
      </div>

      <Card>
        <div className="row-between" style={{ marginBottom: ".8rem" }}>
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="دور بالاسم أو الموبايل أو الصف…" style={{ maxWidth: 360 }} />
          <span className="small muted">{filtered.length} نتيجة</span>
        </div>
        {loading ? (
          <Loading text="بجيب الطلاب…" />
        ) : error ? (
          <ErrorBox message={errorMessage(error)} onRetry={load} />
        ) : filtered.length === 0 ? (
          <EmptyState title={students.length === 0 ? "مفيش طلاب لسه" : "مفيش نتائج مطابقة"}>
            {students.length === 0 ? "أول ما الطلاب يسجلوا في الأكاديمية هيظهروا هنا." : "جرّب كلمة بحث تانية."}
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>الطالب</th>
                  <th>الصف</th>
                  <th>التقدم / المتوسط</th>
                  <th>XP</th>
                  <th>كورسات</th>
                  <th>آخر ظهور</th>
                  <th>الدفع</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div className="row" style={{ gap: ".5rem" }}>
                        <Avatar name={s.name} />
                        <div>
                          <div className="bold small">{s.name || "—"}</div>
                          <div className="tiny muted" dir="ltr">{s.phone || "—"}</div>
                        </div>
                      </div>
                    </td>
                    <td>{s.grade || "—"}</td>
                    <td style={{ minWidth: 110 }}>
                      <div className="tiny muted">{s.avgScore || 0}% متوسط</div>
                      <ProgressBar value={s.avgScore || 0} />
                    </td>
                    <td className="tabular">{num(s.xp || 0)}</td>
                    <td className="tabular">{s.courses || 0}</td>
                    <td className="tiny muted">{s.lastSeenAt ? arDate(s.lastSeenAt) : "—"}</td>
                    <td>
                      <Badge tone={s.paid ? "ok" : "warn"}>{s.paid ? "مدفوع" : "متأخر"}</Badge>
                    </td>
                    <td>
                      <Link href={`/dashboard/students/detail/?id=${s.id}`} className="btn btn-soft btn-sm">الملف</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
