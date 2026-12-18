'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { BookOpen, CalendarDays, Check, FileText, GraduationCap, BrainCircuit, LayoutDashboard, ListTodo, Plus, Trash2 } from 'lucide-react';

type Subject = { id: string; name: string };
type Task = {
  id: string;
  title: string;
  description: string | null;
  subject_id: string | null;
  due_at: string | null;
  status: 'todo' | 'doing' | 'done';
  priority: 'low' | 'normal' | 'high';
  created_at: string;
};

const statusLabels = { todo: 'К выполнению', doing: 'В процессе', done: 'Выполнено' };
const priorityLabels = { low: 'Низкий', normal: 'Обычный', high: 'Высокий' };

export default function TasksPage() {
  const supabase = useMemo(() => createClient(), []);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [priority, setPriority] = useState<'low' | 'normal' | 'high'>('normal');
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState<'all' | 'todo' | 'doing' | 'done'>('all');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      setError('Сессия не найдена. Войди в аккаунт, чтобы просматривать задания.');
      setLoading(false);
      return;
    }
    const [taskResult, subjectResult] = await Promise.all([
      supabase.from('tasks').select('id, title, description, subject_id, due_at, status, priority, created_at').order('due_at', { ascending: true, nullsFirst: false }),
      supabase.from('subjects').select('id, name').order('name', { ascending: true }),
    ]);
    if (taskResult.error) setError('Не удалось загрузить задания: ' + taskResult.error.message);
    else setTasks((taskResult.data ?? []) as Task[]);
    if (subjectResult.error) setError('Не удалось загрузить предметы: ' + subjectResult.error.message);
    else setSubjects(subjectResult.data ?? []);
    setLoading(false);
  }, [supabase]);

  useEffect(() => { void loadData(); }, [loadData]);

  async function addTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError('');
    setNotice('');
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      setError('Сначала войди в аккаунт.');
      setSaving(false);
      return;
    }
    const { error: insertError } = await supabase.from('tasks').insert({
      user_id: user.id,
      title: title.trim(),
      description: description.trim() || null,
      subject_id: subjectId || null,
      due_at: dueAt ? new Date(dueAt).toISOString() : null,
      priority,
    });
    if (insertError) setError('Не удалось добавить задание: ' + insertError.message);
    else {
      setNotice('Задание добавлено и сохранено.');
      setTitle('');
      setDescription('');
      setSubjectId('');
      setDueAt('');
      setPriority('normal');
      setShowForm(false);
      await loadData();
    }
    setSaving(false);
  }

  async function updateStatus(id: string, status: Task['status']) {
    setError('');
    const { error: updateError } = await supabase.from('tasks').update({ status }).eq('id', id);
    if (updateError) setError('Не удалось обновить статус: ' + updateError.message);
    else setTasks(old => old.map(task => task.id === id ? { ...task, status } : task));
  }

  async function deleteTask(id: string) {
    if (!window.confirm('Удалить это задание?')) return;
    const { error: deleteError } = await supabase.from('tasks').delete().eq('id', id);
    if (deleteError) setError('Не удалось удалить задание: ' + deleteError.message);
    else {
      setTasks(old => old.filter(task => task.id !== id));
      setNotice('Задание удалено.');
    }
  }

  const visibleTasks = tasks.filter(task => filter === 'all' || task.status === filter);
  const subjectName = (id: string | null) => subjects.find(subject => subject.id === id)?.name ?? 'Без предмета';
  const formatDate = (value: string | null) => value
    ? new Date(value).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : 'Без срока';

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark"><GraduationCap /></div><div><b>MATVEY STUDY</b><span>PERSONAL ACADEMIC OS</span></div></div>
        <div className="profile"><div className="avatar">M</div><div><b>Матвей</b><span>НУ «ОМА» · группа 1207</span></div><i className="online" /></div>
        <p className="nav-label">РАБОЧЕЕ ПРОСТРАНСТВО</p>
        <nav>
          <Link className="nav-item" href="/"><LayoutDashboard size={18}/>Обзор</Link>
          <Link className="nav-item" href="/schedule"><CalendarDays size={18}/>Расписание</Link>
          <Link className="nav-item" href="/subjects"><BookOpen size={18}/>Предметы</Link>
          <span className="nav-item active"><ListTodo size={18}/>Задания</span>
          <Link className="nav-item" href="/materials"><FileText size={18}/>Материалы</Link>
        <Link className="nav-item" href="/assistant"><BrainCircuit size={18}/>AI-помощник</Link>
        </nav>
      </aside>
      <section className="content">
        <header className="topbar"><span>ЛИЧНОЕ ПРОСТРАНСТВО　/　ЗАДАНИЯ</span><Link href="/" className="link">На главную ↗</Link></header>
        <div className="page">
          <div className="welcome"><div><div className="eyebrow">● ТВОЯ УЧЁБА ПОД КОНТРОЛЕМ</div><h1>Мои задания</h1><p>Дедлайны и учебные задачи в одном месте.</p></div><button className="primary" onClick={() => setShowForm(value => !value)}><Plus size={17}/> Добавить задание</button></div>
          <div className="task-summary">
            <div><span>Всего</span><b>{tasks.length}</b></div>
            <div><span>К выполнению</span><b>{tasks.filter(task => task.status === 'todo').length}</b></div>
            <div><span>В процессе</span><b>{tasks.filter(task => task.status === 'doing').length}</b></div>
            <div><span>Выполнено</span><b>{tasks.filter(task => task.status === 'done').length}</b></div>
          </div>
          {showForm && <section className="panel task-form-panel">
            <div className="panel-head"><div><small>НОВАЯ ЗАДАЧА</small><h2>Добавить задание</h2></div><button className="link" type="button" onClick={() => setShowForm(false)}>Закрыть</button></div>
            <form onSubmit={addTask}>
              <label className="subject-label">Название задания<input className="subject-input" value={title} onChange={event => setTitle(event.target.value)} placeholder="Например, подготовить практическую работу" required /></label>
              <label className="subject-label">Предмет<select className="subject-input" value={subjectId} onChange={event => setSubjectId(event.target.value)}><option value="">Без предмета</option>{subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label>
              <label className="subject-label">Описание<textarea className="subject-input task-description" value={description} onChange={event => setDescription(event.target.value)} placeholder="Что нужно сделать?" rows={3}/></label>
              <div className="task-form-grid">
                <label className="subject-label">Дедлайн<input className="subject-input" type="datetime-local" value={dueAt} onChange={event => setDueAt(event.target.value)}/></label>
                <label className="subject-label">Приоритет<select className="subject-input" value={priority} onChange={event => setPriority(event.target.value as typeof priority)}><option value="low">Низкий</option><option value="normal">Обычный</option><option value="high">Высокий</option></select></label>
              </div>
              <button className="primary" type="submit" disabled={saving}><Plus size={16}/>{saving ? 'Сохраняю…' : 'Сохранить задание'}</button>
            </form>
          </section>}
          {error && <p className="subject-message error">{error}</p>}
          {notice && <p className="subject-message">{notice}</p>}
          <section className="panel task-list-panel">
            <div className="panel-head"><div><small>ТВОЙ СПИСОК</small><h2>Все задания</h2></div><select className="task-filter" value={filter} onChange={event => setFilter(event.target.value as typeof filter)}><option value="all">Все статусы</option><option value="todo">К выполнению</option><option value="doing">В процессе</option><option value="done">Выполнено</option></select></div>
            {loading ? <p className="empty">Загружаю задания…</p> : visibleTasks.length === 0 ? <p className="empty">Заданий пока нет. Добавь первую задачу.</p> : visibleTasks.map(task => (
              <article className="task-db-row" key={task.id}>
                <div className="task-db-main"><div className="task-db-title"><b>{task.title}</b><span className={'priority-dot ' + task.priority}/></div><span>{subjectName(task.subject_id)}</span>{task.description && <p>{task.description}</p>}</div>
                <div className="task-db-meta"><small><CalendarDays size={13}/>{formatDate(task.due_at)}</small><select aria-label="Статус задания" value={task.status} onChange={event => void updateStatus(task.id, event.target.value as Task['status'])}><option value="todo">К выполнению</option><option value="doing">В процессе</option><option value="done">Выполнено</option></select><button className="subject-icon-button danger" aria-label="Удалить задание" onClick={() => void deleteTask(task.id)}><Trash2 size={15}/></button></div>
              </article>
            ))}
          </section>
        </div>
      </section>
    </main>
  );
}
