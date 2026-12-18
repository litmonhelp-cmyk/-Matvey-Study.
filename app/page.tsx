'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { BookOpen, BrainCircuit, CalendarDays, CheckCircle2, Clock3, FileText, GraduationCap, LayoutDashboard, ListTodo, Sparkles, Target, TrendingUp } from 'lucide-react';

type Subject = { id: string; name: string };
type Task = { id: string; title: string; subject_id: string | null; due_at: string | null; status: 'todo' | 'doing' | 'done'; priority: 'low' | 'normal' | 'high' };
type Lesson = { id: string; subject_id: string | null; weekday: number; start_time: string; end_time: string; week_type: 'all' | 'odd' | 'even'; lesson_type: string | null; room: string | null };
const EVEN_WEEK_ANCHOR = '2026-12-14';
function getWeekType(date: Date): 'odd' | 'even' {
  const anchor = new Date(EVEN_WEEK_ANCHOR + 'T12:00:00');
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setHours(12, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const weeks = Math.round((monday.getTime() - anchor.getTime()) / 86400000 / 7);
  return Math.abs(weeks % 2) === 0 ? 'even' : 'odd';
}
const weekdays = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];

export default function Home() {
  const supabase = useMemo(() => createClient(), []);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      setError('Не удалось определить аккаунт. Войди в систему заново.');
      setLoading(false);
      return;
    }
    const [taskResult, lessonResult, subjectResult] = await Promise.all([
      supabase.from('tasks').select('id, title, subject_id, due_at, status, priority').order('due_at', { ascending: true, nullsFirst: false }),
      supabase.from('lessons').select('id, subject_id, weekday, start_time, end_time, week_type, lesson_type, room').order('start_time', { ascending: true }),
      supabase.from('subjects').select('id, name').order('name', { ascending: true }),
    ]);
    const errors = [taskResult.error, lessonResult.error, subjectResult.error].filter(Boolean);
    if (errors.length) setError('Не все данные удалось загрузить: ' + errors.map(item => item?.message).join('; '));
    if (!taskResult.error) setTasks((taskResult.data ?? []) as Task[]);
    if (!lessonResult.error) setLessons((lessonResult.data ?? []) as Lesson[]);
    if (!subjectResult.error) setSubjects((subjectResult.data ?? []) as Subject[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => { void loadData(); }, [loadData]);

  const today = new Date();
  const weekday = today.getDay();
  const weekType = getWeekType(today);
  const subjectName = (id: string | null) => subjects.find(subject => subject.id === id)?.name ?? 'Без предмета';
  const todayLessons = lessons.filter(lesson => lesson.weekday === weekday && (lesson.week_type === 'all' || lesson.week_type === weekType)).sort((a, b) => a.start_time.localeCompare(b.start_time));
  const activeTasks = tasks.filter(task => task.status !== 'done');
  const completed = tasks.filter(task => task.status === 'done').length;
  const upcomingTasks = activeTasks.slice(0, 4);
  const dateLabel = today.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  const formatTime = (value: string) => value.slice(0, 5);
  const formatDue = (value: string | null) => value
    ? new Date(value).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : 'Без дедлайна';

  return <main className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><GraduationCap /></div><div><b>MATVEY STUDY</b><span>PERSONAL ACADEMIC OS</span></div></div>
      <div className="profile"><div className="avatar">M</div><div><b>Матвей</b><span>НУ «ОМА» · группа 1207</span></div><i className="online" /></div>
      <p className="nav-label">РАБОЧЕЕ ПРОСТРАНСТВО</p>
      <nav>
        <span className="nav-item active"><LayoutDashboard size={18}/>Обзор</span>
        <Link className="nav-item" href="/schedule"><CalendarDays size={18}/>Расписание</Link>
        <Link className="nav-item" href="/subjects"><BookOpen size={18}/>Предметы</Link>
        <Link className="nav-item" href="/tasks"><ListTodo size={18}/>Задания<small>{activeTasks.length}</small></Link>
        <Link className="nav-item" href="/materials"><FileText size={18}/>Материалы</Link>
        <Link className="nav-item" href="/assistant"><BrainCircuit size={18}/>AI-помощник</Link>
      </nav>
      <div className="side-bottom"><div className="progress-card"><Target size={17}/><div><b>Учебный прогресс</b><span>{completed} из {tasks.length} заданий</span><div className="progress"><i style={{ width: (tasks.length ? completed / tasks.length * 100 : 0) + '%' }}/></div></div></div></div>
    </aside>
    <section className="content">
      <header className="topbar"><span>ЛИЧНОЕ ПРОСТРАНСТВО　/　ОБЗОР</span><div className="date-chip"><CalendarDays size={15}/> {dateLabel}</div></header>
      <div className="page">
        <div className="welcome"><div><div className="eyebrow">● ТВОЯ УЧЁБА ПОД КОНТРОЛЕМ</div><h1>Добрый день, Матвей</h1><p>Твоё учебное пространство в одном месте.</p></div><Link className="primary" href="/tasks">Открыть задания ↗</Link></div>
        {error && <p className="subject-message error">{error}</p>}
        <div className="stats">
          <Stat icon={<CalendarDays/>} label="Занятий сегодня" value={loading ? '…' : String(todayLessons.length)} hint={weekdays[weekday]}/>
          <Stat icon={<ListTodo/>} label="Активные задания" value={loading ? '…' : String(activeTasks.length)} hint="Требуют внимания"/>
          <Stat icon={<CheckCircle2/>} label="Выполнено" value={loading ? '…' : (tasks.length ? Math.round(completed / tasks.length * 100) + '%' : '0%')} hint={completed + ' из ' + tasks.length + ' заданий'}/>
          <Stat icon={<TrendingUp/>} label="Предметы" value={loading ? '…' : String(subjects.length)} hint="В твоём учебном плане"/>
        </div>
        <div className="main-grid">
          <section className="panel"><div className="panel-head"><div><small>ПЛАН НА ДЕНЬ · {weekType === 'even' ? 'ЧЁТНАЯ' : 'НЕЧЁТНАЯ'} НЕДЕЛЯ</small><h2>Расписание</h2></div><Link className="link" href="/schedule">Всё расписание ↗</Link></div>
            {loading ? <p className="empty">Загружаю расписание…</p> : todayLessons.length ? todayLessons.map((lesson, index) => <div className="lesson" key={lesson.id}><div className="time"><b>{formatTime(lesson.start_time)}</b><span>{formatTime(lesson.end_time)}</span></div><i className={'mark ' + (index % 3 === 0 ? 'blue' : index % 3 === 1 ? 'violet' : 'amber')}/><div><b>{subjectName(lesson.subject_id)}</b><span>{lesson.lesson_type || 'Занятие'}{lesson.room ? ' · Аудитория ' + lesson.room : ''}</span></div><small>{String(index + 1).padStart(2, '0')}</small></div>) : <p className="empty">{weekday === 0 || weekday === 6 ? 'Сегодня выходной. Занятий нет.' : 'На сегодня занятия не добавлены.'}</p>}
            <p className="footnote"><Clock3 size={14}/> Данные загружаются из твоего расписания.</p>
          </section>
          <section className="panel ai"><div className="orb"><Sparkles/></div><small>MATVEY AI</small><h2>Твой учебный<br/>помощник</h2><p>Планирование подготовки, объяснение сложных тем и контроль дедлайнов.</p><Link href="/assistant" className="soon">Открыть AI-помощника ↗</Link></section>
        </div>
        <section className="panel tasks"><div className="panel-head"><div><small>НЕ ПОТЕРЯЙ ИЗ ВИДУ</small><h2>Ближайшие задания</h2></div><Link className="link" href="/tasks">Все задания ↗</Link></div>
          {loading ? <p className="empty">Загружаю задания…</p> : upcomingTasks.length ? upcomingTasks.map(task => <div className="task" key={task.id}><span className={task.status === 'doing' ? 'priority-dot high' : 'priority-dot normal'}/><div className="task-copy"><b>{task.title}</b><span>{subjectName(task.subject_id)}</span></div><small>{formatDue(task.due_at)}</small></div>) : <p className="empty">Активных заданий пока нет. Можно немного выдохнуть 🙂</p>}
        </section>
        <footer>MATVEY STUDY <span>•</span> PERSONAL ACADEMIC SYSTEM <span className="version">VERSION 0.2.0</span></footer>
      </div>
    </section>
  </main>;
}
function Stat({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string; hint: string }) {
  return <div className="stat"><div className="stat-icon">{icon}</div><span>{label}</span><b>{value}</b><small>{hint}</small></div>;
}
