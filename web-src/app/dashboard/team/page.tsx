"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Button, Card, Field, Input, Loading, Notice, Select } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

type Any = any;

export default function TeamPage() {
  const { auth, ready } = useRequireAuth(["teacher"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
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
      setMsg(L("الدور اتحفظ.", "The role was saved."));
      await load();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const createRole = async () => {
    setBusy("newrole"); setErr(""); setMsg("");
    try {
      await api("/team/roles", { method: "POST", body: { name: newRoleName, perms: newRolePerms } });
      setNewRoleName(""); setNewRolePerms([]);
      setMsg(L("الدور اتعمل.", "The role was created."));
      await load();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const deleteRole = async (id: string) => {
    if (!window.confirm(L("تحذف الدور؟", "Delete this role?"))) return;
    setBusy(`del:${id}`); setErr("");
    try { await api(`/team/roles/${id}`, { method: "DELETE" }); await load(); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const createMember = async () => {
    setBusy("newmember"); setErr(""); setMsg("");
    try {
      await api("/team/members", { method: "POST", body: { name: mName, email: mEmail, password: mPass, roleId: mRole } });
      setMName(""); setMEmail(""); setMPass("");
      setMsg(L("العضو اتعمل — يقدر يدخل من باب الأكاديمية بإيميله.", "The member was created — they can sign in at the academy's door with their email."));
      await load();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const patchMember = async (id: string, patch: Any) => {
    setBusy(`mem:${id}`); setErr("");
    try { await api(`/team/members/${id}`, { method: "PATCH", body: patch }); await load(); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const removeMember = async (id: string) => {
    if (!window.confirm(L("تشيل العضو من الفريق؟", "Remove this member from the team?"))) return;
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
          <h1>{L("فريق العمل والصلاحيات", "Team and permissions")}</h1>
          <p>{L("ضيف ناس تشتغل معاك جوه أكاديميتك، وكل واحد يشوف بس اللي إنت مسموح لك بيه أصلًا.", "Add people to work with you inside your academy, and each one sees only what you're allowed to see yourself.")}</p>
        </div>
        <Badge tone={teamOn ? "ok" : "warn"}>{teamOn ? L("الفريق مفعّل", "Team enabled") : L("مقفول في باقتك", "Locked on your plan")}</Badge>
      </div>

      {err && <Notice tone="error">{err}</Notice>}
      {msg && <Notice tone="ok">{msg}</Notice>}

      {!teamOn && (
        <Card>
          <h2 className="card-title">{L("ميزة الفريق مش مفتوحة في باقتك", "The team feature isn't open on your plan")}</h2>
          <p className="card-sub">{L("فريق العمل والصلاحيات ميزة باقة. لما تتفتح، هتقدر تضيف مدير ومدرسين مساعدين ومحاسب ودعم، وتحدد كل واحد يوصل لإيه.", "Team and permissions is a plan feature. Once it's open you can add a manager, assistant teachers, an accountant and support, and set what each of them can reach.")}</p>
          <div className="row" style={{ marginTop: ".8rem" }}>
            <Link href="/dashboard/subscription/" className="btn btn-primary">{L("شوف الباقة", "See the plan")}</Link>
          </div>
        </Card>
      )}

      {teamOn && (
        <>
          <Card>
            <div className="row-between">
              <div>
                <h2 className="card-title">{L("الأدوار", "Roles")}</h2>
                <p className="card-sub">{L("كل دور بتختار له من الميزات اللي عندك إنت بس — مش ممكن تدّي حد حاجة إنت مش مالكها.", "For each role you choose from the features you have yourself — you can't give anyone something you don't own.")}</p>
              </div>
              <Badge>{data.roles.length} {L("دور", "roles")}</Badge>
            </div>
            <div className="grid-2" style={{ marginTop: ".7rem", alignItems: "start" }}>
              {(data.roles || []).map((r: Any) => (
                <div key={r.id} className="card card-flat" style={{ padding: ".8rem" }}>
                  <div className="row-between">
                    <strong>{r.name}</strong>
                    <div className="row" style={{ gap: ".3rem" }}>
                      {r.isPreset && <Badge tone="default">{L("افتراضي", "Preset")}</Badge>}
                      <Badge tone="brand">{r.perms.length} {L("صلاحية", "permissions")}</Badge>
                    </div>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: ".5rem" }} onClick={() => setOpenRole(openRole === r.id ? "" : r.id)}>
                    {openRole === r.id ? L("إخفاء الصلاحيات", "Hide permissions") : L("تعديل الصلاحيات", "Edit permissions")}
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
                        <Button size="sm" onClick={() => saveRole(r)} disabled={busy === `role:${r.id}`}>{L("حفظ", "Save")}</Button>
                        {!r.isPreset && <Button size="sm" variant="ghost" onClick={() => deleteRole(r.id)} disabled={busy === `del:${r.id}`}>{L("حذف الدور", "Delete the role")}</Button>}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="card card-flat" style={{ padding: ".9rem", marginTop: ".8rem" }}>
              <h3 className="small bold">{L("دور جديد", "New role")}</h3>
              <div className="row" style={{ marginTop: ".5rem", flexWrap: "wrap" }}>
                <Input placeholder={L("اسم الدور (مثال: مشرف الحضور)", "Role name (e.g. Attendance supervisor)")} value={newRoleName} onChange={(e) => setNewRoleName(e.target.value)} style={{ maxWidth: 260 }} />
              </div>
              <div className="grid-3" style={{ marginTop: ".5rem" }}>
                {available.map((f: Any) => (
                  <label key={f.id} className="item-edit" style={{ flexDirection: "row", alignItems: "center", gap: ".35rem", cursor: "pointer" }}>
                    <input type="checkbox" checked={newRolePerms.includes(f.id)} onChange={() => setNewRolePerms((c) => c.includes(f.id) ? c.filter((x) => x !== f.id) : [...c, f.id])} />
                    <span className="small">{f.name}</span>
                  </label>
                ))}
              </div>
              <Button size="sm" style={{ marginTop: ".6rem" }} onClick={createRole} disabled={busy === "newrole" || newRoleName.trim().length < 2}>{L("إنشاء الدور", "Create the role")}</Button>
            </div>
          </Card>

          <Card>
            <div className="row-between">
              <h2 className="card-title">{L("أعضاء الفريق", "Team members")}</h2>
              <Badge>{data.members.length} {L("عضو", "members")}</Badge>
            </div>
            {(data.members || []).length === 0 ? (
              <p className="small muted" style={{ marginTop: ".5rem" }}>{L("مفيش أعضاء لسه. ضيف أول واحد تحت.", "No members yet. Add the first one below.")}</p>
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
                        <Badge tone={m.active ? "ok" : "warn"}>{m.active ? L("نشط", "Active") : L("موقوف", "Suspended")}</Badge>
                        <Button size="sm" variant="ghost" onClick={() => patchMember(m.id, { active: !m.active })}>{m.active ? L("إيقاف", "Suspend") : L("تنشيط", "Reactivate")}</Button>
                        <Button size="sm" variant="ghost" onClick={() => removeMember(m.id)}>{L("شيل", "Remove")}</Button>
                      </div>
                      <span className="tiny muted">{L("دور:", "Role:")} {role?.name || "—"} · {L("صلاحيات فعلية:", "effective permissions:")} {(role?.usable || []).length}</span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="card card-flat" style={{ padding: ".9rem", marginTop: ".8rem" }}>
              <h3 className="small bold">{L("عضو جديد", "New member")}</h3>
              <div className="form-grid" style={{ marginTop: ".5rem" }}>
                <Field label={L("الاسم", "Name")}><Input value={mName} onChange={(e) => setMName(e.target.value)} /></Field>
                <Field label={L("الإيميل (للدخول)", "Email (for signing in)")}><Input dir="ltr" value={mEmail} onChange={(e) => setMEmail(e.target.value)} /></Field>
                <Field label={L("باسورد مبدئي", "Initial password")}><Input dir="ltr" value={mPass} onChange={(e) => setMPass(e.target.value)} placeholder={L("٦ حروف على الأقل", "At least 6 characters")} /></Field>
                <Field label={L("الدور", "Role")}>
                  <Select value={mRole} onChange={(e) => setMRole(e.target.value)}>
                    {(data.roles || []).map((r: Any) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </Select>
                </Field>
              </div>
              <Button size="sm" style={{ marginTop: ".6rem" }} onClick={createMember} disabled={busy === "newmember" || !mEmail || mPass.length < 6 || !mRole}>{L("إضافة العضو", "Add the member")}</Button>
              <p className="tiny muted" style={{ marginTop: ".4rem" }}>{L("العضو بيدخل من باب الأكاديمية بنفس الإيميل والباسورد، وبيلاقي اللي دوره بيسمح بيه بس.", "The member signs in at the academy's door with that email and password, and finds only what their role allows.")}</p>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
