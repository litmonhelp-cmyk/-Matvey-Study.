'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { ArrowLeft, BookOpen, CalendarDays, Check, FileText, GraduationCap, BrainCircuit, LayoutDashboard, ListTodo, Plus, Pencil, Trash2, X } from 'lucide-react';

type Subject = {
  id: string;
  name: string;
  teacher: string | null;
  color: string | null;
  created_at: string;
};

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [name, setName] = useState('');
  const [teacher, setTeacher] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const supabase = useMemo(() => createClient(), []);

  const loadSubjects = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      setError('Сессия не найдена. Войди в аккаунт, чтобы просматривать свои предметы.');
      setLoading(false);
      return;
    }
    const { data, error: queryError } = await supabase
      .from('subjects')
      .select('id, name, teacher, color, created_at')
      .order('name', { ascending: true });
    if (queryError) setError('Не удалось загрузить предметы: ' + queryError.message);
    else setSubjects(data ?? []);
    setLoading(false);
  }, [supabase]);

  useEffect(() => { void loadSubjects(); }, [loadSubjects]);

  function resetForm() {
    setName('');
    setTeacher('');
    setEditingId(null);
  }

  async function saveSubject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError('');
    setNotice('');
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      setError('Сначала войди в аккаунт.');
      setSaving(false);
      return;
    }
    const values = { name: name.trim(), teacher: teacher.trim() || null };
    const result = editingId
      ? await supabase.from('subjects').update(values).eq('id', editingId)
      : await supabase.from('subjects').insert({ ...values, user_id: user.id });
    if (result.error) setError('Не удалось сохранить предмет: ' + result.error.message);
    else {
      setNotice(editingId ? 'Предмет обновлён.' : 'Предмет добавлен.');
      resetForm();
      await loadSubjects();
    }
    setSaving(false);
  }

  async function deleteSubject(id: string) {
    if (!window.confirm('Удалить этот предмет?')) return;
    setError('');
    const { error: deleteError } = await supabase.from('subjects').delete().eq('id', id);
    if (deleteError) setError('Не удалось удалить предмет: ' + deleteError.message);
    else {
      setNotice('Предмет удалён.');
      await loadSubjects();
    }
  }

  function editSubject(subject: Subject) {
    setEditingId(subject.id);
    setName(subject.name);
    setTeacher(subject.teacher ?? '');
    setNotice('');
    setError('');
  }

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark"><BookOpen /></div><div><b>MATVEY STUDY</b><span>PERSONAL ACADEMIC OS</span></div></div>
        <div className="profile"><div className="avatar">M</div><div><b>Матвей</b><span>НУ «ОМА» · группа 1207</span></div><i className="online" /></div>
        <p className="nav-label">РАБОЧЕЕ ПРОСТРАНСТВО</p>
        <nav>
          <Link className="nav-item" href="/"><LayoutDashboard size={18}/>Обзор</Link>
          <Link className="nav-item" href="/schedule"><CalendarDays size={18}/>Расписание</Link>
          <span className="nav-item active"><BookOpen size={18}/>Предметы</span>
          <Link className="nav-item" href="/tasks"><ListTodo size={18}/>Задания</Link>
          <Link className="nav-item" href="/materials"><FileText size={18}/>Материалы</Link>
        <Link className="nav-item" href="/assistant"><BrainCircuit size={18}/>AI-помощник</Link>
        </nav>
      </aside>
      <section className="content">
        <header className="topbar"><span>ЛИЧНОЕ ПРОСТРАНСТВО　/　ПРЕДМЕТЫ</span><Link href="/" className="link"><ArrowLeft size={14} style={{display:'inline',verticalAlign:'middle'}}/> На главную</Link></header>
        <div className="page">
          <div className="welcome"><div><div className="eyebrow">● ТВОЯ УЧЁБА ПОД КОНТРОЛЕМ</div><h1>Мои предметы</h1><p>Дисциплины сохраняются в твоей базе Supabase.</p></div></div>
          <section className="panel">
            <div className="panel-head"><div><small>УЧЕБНАЯ БАЗА</small><h2>{editingId ? 'Редактировать предмет' : 'Добавить предмет'}</h2></div></div>
            <form onSubmit={saveSubject}>
              <label className="subject-label">Название дисциплины<input className="subject-input" value={name} onChange={e => setName(e.target.value)} placeholder="Например, Математичні основи судноводіння" required /></label>
              <label className="subject-label">Преподаватель (необязательно)<input className="subject-input" value={teacher} onChange={e => setTeacher(e.target.value)} placeholder="Имя и фамилия" /></label>
              <div className="subject-actions"><button className="primary" type="submit" disabled={saving}>{editingId ? <Check size={16}/> : <Plus size={16}/>} {saving ? 'Сохраняю…' : editingId ? 'Сохранить изменения' : 'Добавить предмет'}</button>{editingId && <button className="link" type="button" onClick={resetForm}><X size={14}/> Отмена</button>}</div>
            </form>
          </section>
          {error && <p className="subject-message error">{error}</p>}
          {notice && <p className="subject-message">{notice}</p>}
          <section className="panel" style={{marginTop:15}}>
            <div className="panel-head"><div><small>SUPABASE DATABASE</small><h2>Список дисциплин</h2></div><span className="subject-count">{subjects.length}</span></div>
            {loading ? <p className="empty">Загружаю предметы…</p> : subjects.length === 0 ? <p className="empty">Пока предметов нет. Добавь первую дисциплину выше.</p> : subjects.map(subject => (
              <div className="subject-row" key={subject.id}><div className="subject-symbol"><BookOpen size={17}/></div><div className="task-copy"><b>{subject.name}</b><span>{subject.teacher || 'Преподаватель не указан'}</span></div><button className="subject-icon-button" aria-label="Редактировать" onClick={() => editSubject(subject)}><Pencil size={15}/></button><button className="subject-icon-button danger" aria-label="Удалить" onClick={() => void deleteSubject(subject.id)}><Trash2 size={15}/></button></div>
            ))}
          </section>
        </div>
      </section>
    </main>
  );
}
