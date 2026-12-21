"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Button, Card, Field, Input, Loading, Notice, Select } from "@/components/ui";

type Any = any;

export default function TeamPage() {
  const { auth, ready } = useRequireAuth(["teacher"]);
  const [data, setData] = useState<Any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [openRole, setOpenRole] = useState("");

  const [newRoleName, setNewRoleName] = useState("");
  const [newRolePerms, setNewRolePerms] = useState<string[]>([]);
  const [mName, setMName] = useState("");
  const [mEmail, setMEmail] = useState("");
  const [mPass, setMPass] = useState("");
  const [mRole, setMRole] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await api<Any>("/team");
      setData(res);
    } catch (e) { setErr(errorMessage(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { if (ready && auth) load(); }, [ready, auth, load]);
  useEffect(() => {
    if (!mRole && data?.roles?.length) setMRole(data.roles[0].id);
  }, [data, mRole]);

  const saveRole = async (role: Any) => {
    setBusy(`role:${role.id}`); setErr(""); setMsg("");
    try {
      await api(`/team/roles/${role.id}`, { method: "PATCH", body: { name: role.name, perms: role.perms } });
      setMsg("الدور اتحفظ.");
      await load();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const createRole = async () => {
    setBusy("newrole"); setErr(""); setMsg("");
    try {
      await api("/team/roles", { method: "POST", body: { name: newRoleName, perms: newRolePerms } });
      setNewRoleName(""); setNewRolePerms([]);
      setMsg("الدور اتعمل.");
      await load();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const deleteRole = async (id: string) => {
    if (!window.confirm("تحذف الدور؟")) return;
    setBusy(`del:${id}`); setErr("");
    try { await api(`/team/roles/${id}`, { method: "DELETE" }); await load(); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const createMember = async () => {
    setBusy("newmember"); setErr(""); setMsg("");
    try {
      await api("/team/members", { method: "POST", body: { name: mName, email: mEmail, password: mPass, roleId: mRole } });
      setMName(""); setMEmail(""); setMPass("");
      setMsg("العضو اتعمل — يقدر يدخل من باب الأكاديمية بإيميله.");
      await load();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const patchMember = async (id: string, patch: Any) => {
    setBusy(`mem:${id}`); setErr("");
    try { await api(`/team/members/${id}`, { method: "PATCH", body: patch }); await load(); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const removeMember = async (id: string) => {
    if (!window.confirm("تشيل العضو من الفريق؟")) return;
    setBusy(`rm:${id}`); setErr("");
    try { await api(`/team/members/${id}`, { method: "DELETE" }); await load(); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  if (!ready || loading) return <Loading />;
  if (err && !data) return <Notice tone="error">{err}</Notice>;

  const available: Any[] = data?.available || [];
  const availableIds = available.map((f) => f.id);
  const teamOn = !!data?.teamEnabled;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>فريق العمل والصلاحيات</h1>
          <p>ضيف ناس تشتغل معاك جوه أكاديميتك، وكل واحد يشوف بس اللي إنت مسموح لك بيه أصلًا.</p>
        </div>
        <Badge tone={teamOn ? "ok" : "warn"}>{teamOn ? "الفريق مفعّل" : "مقفول في باقتك"}</Badge>
      </div>

      {err && <Notice tone="error">{err}</Notice>}
      {msg && <Notice tone="ok">{msg}</Notice>}

      {!teamOn && (
        <Card>
          <h2 className="card-title">ميزة الفريق مش مفتوحة في باقتك</h2>
          <p className="card-sub">فريق العمل والصلاحيات ميزة باقة. لما تتفتح، هتقدر تضيف مدير ومدرسين مساعدين ومحاسب ودعم، وتحدد كل واحد يوصل لإيه.</p>
          <div className="row" style={{ marginTop: ".8rem" }}>
            <Link href="/dashboard/subscription/" className="btn btn-primary">شوف الباقة</Link>
          </div>
        </Card>
      )}

      {teamOn && (
        <>
          <Card>
            <div className="row-between">
              <div>
                <h2 className="card-title">الأدوار</h2>
                <p className="card-sub">كل دور بتختار له من الميزات اللي عندك إنت بس — مش ممكن تدّي حد حاجة إنت مش مالكها.</p>
              </div>
              <Badge>{data.roles.length} دور</Badge>
            </div>
            <div className="grid-2" style={{ marginTop: ".7rem", alignItems: "start" }}>
              {(data.roles || []).map((r: Any) => (
                <div key={r.id} className="card card-flat" style={{ padding: ".8rem" }}>
                  <div className="row-between">
                    <strong>{r.name}</strong>
                    <div className="row" style={{ gap: ".3rem" }}>
                      {r.isPreset && <Badge tone="default">افتراضي</Badge>}
                      <Badge tone="brand">{r.perms.length} صلاحية</Badge>
                    </div>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: ".5rem" }} onClick={() => setOpenRole(openRole === r.id ? "" : r.id)}>
                    {openRole === r.id ? "إخفاء الصلاحيات" : "تعديل الصلاحيات"}
                  </button>
                  {openRole === r.id && (
                    <div className="stack-sm" style={{ marginTop: ".5rem" }}>
                      <Input value={r.name} onChange={(e) => setData((d: Any) => ({ ...d, roles: d.roles.map((x: Any) => x.id === r.id ? { ...x, name: e.target.value } : x) }))} />
                      <div className="grid-3">
                        {available.map((f: Any) => (
                          <label key={f.id} className="item-edit" style={{ flexDirection: "row", alignItems: "center", gap: ".35rem", cursor: "pointer" }}>
                            <input
                              type="checkbox"
                              checked={r.perms.includes(f.id)}
                              onChange={() => setData((d: Any) => ({
                                ...d,
                                roles: d.roles.map((x: Any) => x.id === r.id
                                  ? { ...x, perms: x.perms.includes(f.id) ? x.perms.filter((p: string) => p !== f.id) : [...x.perms, f.id] }
                                  : x),
                              }))}
                            />
                            <span className="small">{f.name}</span>
                          </label>
                        ))}
                      </div>
                      <div className="row">
                        <Button size="sm" onClick={() => saveRole(r)} disabled={busy === `role:${r.id}`}>حفظ</Button>
                        {!r.isPreset && <Button size="sm" variant="ghost" onClick={() => deleteRole(r.id)} disabled={busy === `del:${r.id}`}>حذف الدور</Button>}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="card card-flat" style={{ padding: ".9rem", marginTop: ".8rem" }}>
              <h3 className="small bold">دور جديد</h3>
              <div className="row" style={{ marginTop: ".5rem", flexWrap: "wrap" }}>
                <Input placeholder="اسم الدور (مثال: مشرف الحضور)" value={newRoleName} onChange={(e) => setNewRoleName(e.target.value)} style={{ maxWidth: 260 }} />
              </div>
              <div className="grid-3" style={{ marginTop: ".5rem" }}>
                {available.map((f: Any) => (
                  <label key={f.id} className="item-edit" style={{ flexDirection: "row", alignItems: "center", gap: ".35rem", cursor: "pointer" }}>
                    <input type="checkbox" checked={newRolePerms.includes(f.id)} onChange={() => setNewRolePerms((c) => c.includes(f.id) ? c.filter((x) => x !== f.id) : [...c, f.id])} />
                    <span className="small">{f.name}</span>
                  </label>
                ))}
              </div>
              <Button size="sm" style={{ marginTop: ".6rem" }} onClick={createRole} disabled={busy === "newrole" || newRoleName.trim().length < 2}>إنشاء الدور</Button>
            </div>
          </Card>

          <Card>
            <div className="row-between">
              <h2 className="card-title">أعضاء الفريق</h2>
              <Badge>{data.members.length} عضو</Badge>
            </div>
            {(data.members || []).length === 0 ? (
              <p className="small muted" style={{ marginTop: ".5rem" }}>مفيش أعضاء لسه. ضيف أول واحد تحت.</p>
            ) : (
              <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                {data.members.map((m: Any) => {
                  const role = (data.roles || []).find((r: Any) => r.id === m.roleId);
                  return (
                    <div key={m.id} className="item-edit" style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: ".5rem" }}>
                      <div>
                        <strong className="small">{m.name}</strong>
                        <div className="tiny muted" dir="ltr">{m.email}</div>
                      </div>
                      <div className="row" style={{ gap: ".4rem", flexWrap: "wrap" }}>
                        <Select value={m.roleId || ""} onChange={(e) => patchMember(m.id, { roleId: e.target.value })} style={{ maxWidth: 190 }}>
                          {(data.roles || []).map((r: Any) => <option key={r.id} value={r.id}>{r.name}</option>)}
                        </Select>
                        <Badge tone={m.active ? "ok" : "warn"}>{m.active ? "نشط" : "موقوف"}</Badge>
                        <Button size="sm" variant="ghost" onClick={() => patchMember(m.id, { active: !m.active })}>{m.active ? "إيقاف" : "تنشيط"}</Button>
                        <Button size="sm" variant="ghost" onClick={() => removeMember(m.id)}>شيل</Button>
                      </div>
                      <span className="tiny muted">دور: {role?.name || "—"} · صلاحيات فعلية: {(role?.usable || []).length}</span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="card card-flat" style={{ padding: ".9rem", marginTop: ".8rem" }}>
              <h3 className="small bold">عضو جديد</h3>
              <div className="form-grid" style={{ marginTop: ".5rem" }}>
                <Field label="الاسم"><Input value={mName} onChange={(e) => setMName(e.target.value)} /></Field>
                <Field label="الإيميل (للدخول)"><Input dir="ltr" value={mEmail} onChange={(e) => setMEmail(e.target.value)} /></Field>
                <Field label="باسورد مبدئي"><Input dir="ltr" value={mPass} onChange={(e) => setMPass(e.target.value)} placeholder="٦ حروف على الأقل" /></Field>
                <Field label="الدور">
                  <Select value={mRole} onChange={(e) => setMRole(e.target.value)}>
                    {(data.roles || []).map((r: Any) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </Select>
                </Field>
              </div>
              <Button size="sm" style={{ marginTop: ".6rem" }} onClick={createMember} disabled={busy === "newmember" || !mEmail || mPass.length < 6 || !mRole}>إضافة العضو</Button>
              <p className="tiny muted" style={{ marginTop: ".4rem" }}>العضو بيدخل من باب الأكاديمية بنفس الإيميل والباسورد، وبيلاقي اللي دوره بيسمح بيه بس.</p>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
