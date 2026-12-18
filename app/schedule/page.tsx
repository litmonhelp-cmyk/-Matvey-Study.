'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { ArrowLeft, BookOpen, CalendarDays, Clock3, FileText, GraduationCap, BrainCircuit, LayoutDashboard, ListTodo, Plus, Trash2, Pencil, X, Check } from 'lucide-react';

type Subject = { id: string; name: string };
type Lesson = {
  id: string; subject_id: string | null; weekday: number; start_time: string; end_time: string;
  week_type: 'all' | 'odd' | 'even'; lesson_type: string | null; room: string | null; notes: string | null;
};
const weekdays = [{ value: 1, label: 'Понедельник' }, { value: 2, label: 'Вторник' }, { value: 3, label: 'Среда' }, { value: 4, label: 'Четверг' }, { value: 5, label: 'Пятница' }];
const standardTimes = [{ start: '09:00', end: '10:20', label: '1-я пара · 09:00–10:20' }, { start: '10:30', end: '11:50', label: '2-я пара · 10:30–11:50' }, { start: '12:10', end: '13:30', label: '3-я пара · 12:10–13:30' }];
// 14 декабря 2026 года пользователь обозначил как чётную неделю.
const EVEN_WEEK_ANCHOR = '2026-12-14';
function getWeekType(date: Date): 'odd' | 'even' {
  const anchor = new Date(EVEN_WEEK_ANCHOR + 'T12:00:00');
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setHours(12, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const days = Math.round((monday.getTime() - anchor.getTime()) / 86400000);
  const weeks = Math.floor(days / 7);
  return Math.abs(weeks % 2) === 0 ? 'even' : 'odd';
}
const weekLabel = (type: 'odd' | 'even') => type === 'even' ? 'Чётная неделя' : 'Нечётная неделя';

export default function SchedulePage() {
  const supabase = useMemo(() => createClient(), []);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [weekType, setWeekType] = useState<'odd' | 'even'>(() => getWeekType(new Date()));
  const [weekday, setWeekday] = useState(1);
  const [subjectId, setSubjectId] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:20');
  const [timePreset, setTimePreset] = useState('0');
  const [lessonType, setLessonType] = useState('Лекция');
  const [room, setRoom] = useState('');
  const [notes, setNotes] = useState('');
  const [lessonWeek, setLessonWeek] = useState<'all' | 'odd' | 'even'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true); setError('');
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { setError('Сессия не найдена. Войди в аккаунт, чтобы открыть расписание.'); setLoading(false); return; }
    const [lessonResult, subjectResult] = await Promise.all([
      supabase.from('lessons').select('id, subject_id, weekday, start_time, end_time, week_type, lesson_type, room, notes').order('weekday').order('start_time'),
      supabase.from('subjects').select('id, name').order('name'),
    ]);
    if (lessonResult.error) setError('Не удалось загрузить расписание: ' + lessonResult.error.message);
    else setLessons((lessonResult.data ?? []) as Lesson[]);
    if (subjectResult.error) setError('Не удалось загрузить предметы: ' + subjectResult.error.message);
    else setSubjects(subjectResult.data ?? []);
    setLoading(false);
  }, [supabase]);

  useEffect(() => { void loadData(); }, [loadData]);

  function resetForm() {
    setEditingId(null); setSubjectId(''); setWeekday(1); setStartTime('09:00'); setEndTime('10:20');
    setTimePreset('0'); setLessonType('Лекция'); setRoom(''); setNotes(''); setLessonWeek('all'); setShowForm(false);
  }
  function choosePreset(value: string) {
    setTimePreset(value);
    if (value !== 'custom') {
      const preset = standardTimes[Number(value)];
      if (preset) { setStartTime(preset.start); setEndTime(preset.end); }
    }
  }
  function editLesson(lesson: Lesson) {
    setEditingId(lesson.id); setSubjectId(lesson.subject_id ?? ''); setWeekday(lesson.weekday);
    setStartTime(lesson.start_time.slice(0, 5)); setEndTime(lesson.end_time.slice(0, 5));
    const found = standardTimes.findIndex(item => item.start === lesson.start_time.slice(0, 5) && item.end === lesson.end_time.slice(0, 5));
    setTimePreset(found >= 0 ? String(found) : 'custom');
    setLessonType(lesson.lesson_type ?? 'Лекция'); setRoom(lesson.room ?? ''); setNotes(lesson.notes ?? '');
    setLessonWeek(lesson.week_type); setShowForm(true); setNotice(''); setError('');
  }
  async function saveLesson(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!subjectId) { setError('Сначала добавь предмет в разделе «Предметы» и выбери его.'); return; }
    setSaving(true); setError(''); setNotice('');
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { setError('Сначала войди в аккаунт.'); setSaving(false); return; }
    const values = { user_id: user.id, subject_id: subjectId, weekday, start_time: startTime, end_time: endTime, week_type: lessonWeek, lesson_type: lessonType, room: room.trim() || null, notes: notes.trim() || null };
    const result = editingId
      ? await supabase.from('lessons').update({ subject_id: subjectId, weekday, start_time: startTime, end_time: endTime, week_type: lessonWeek, lesson_type: lessonType, room: room.trim() || null, notes: notes.trim() || null }).eq('id', editingId)
      : await supabase.from('lessons').insert(values);
    if (result.error) setError('Не удалось сохранить занятие: ' + result.error.message);
    else { setNotice(editingId ? 'Занятие обновлено.' : 'Занятие добавлено.'); resetForm(); await loadData(); }
    setSaving(false);
  }
  async function deleteLesson(id: string) {
    if (!window.confirm('Удалить это занятие из расписания?')) return;
    const { error: deleteError } = await supabase.from('lessons').delete().eq('id', id);
    if (deleteError) setError('Не удалось удалить занятие: ' + deleteError.message);
    else { setLessons(old => old.filter(item => item.id !== id)); setNotice('Занятие удалено.'); }
  }

  const visibleLessons = lessons.filter(item => item.weekday === weekday && (item.week_type === 'all' || item.week_type === weekType));
  const subjectName = (id: string | null) => subjects.find(item => item.id === id)?.name ?? 'Предмет не выбран';
  const timeText = (value: string) => value.slice(0, 5);
  const today = new Date();
  const currentWeek = getWeekType(today);

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark"><GraduationCap /></div><div><b>MATVEY STUDY</b><span>PERSONAL ACADEMIC OS</span></div></div>
        <div className="profile"><div className="avatar">M</div><div><b>Матвей</b><span>НУ «ОМА» · группа 1207</span></div><i className="online" /></div>
        <p className="nav-label">РАБОЧЕЕ ПРОСТРАНСТВО</p>
        <nav>
          <Link className="nav-item" href="/"><LayoutDashboard size={18}/>Обзор</Link>
          <span className="nav-item active"><CalendarDays size={18}/>Расписание</span>
          <Link className="nav-item" href="/subjects"><BookOpen size={18}/>Предметы</Link>
          <Link className="nav-item" href="/tasks"><ListTodo size={18}/>Задания</Link>
          <Link className="nav-item" href="/materials"><FileText size={18}/>Материалы</Link>
        <Link className="nav-item" href="/assistant"><BrainCircuit size={18}/>AI-помощник</Link>
        </nav>
      </aside>
      <section className="content">
        <header className="topbar"><span>ЛИЧНОЕ ПРОСТРАНСТВО　/　РАСПИСАНИЕ</span><Link href="/" className="link"><ArrowLeft size={14} style={{display:'inline',verticalAlign:'middle'}}/> На главную</Link></header>
        <div className="page">
          <div className="welcome"><div><div className="eyebrow">● ТВОЯ УЧЁБА ПОД КОНТРОЛЕМ</div><h1>Моё расписание</h1><p>Занятия по дням недели с автоматическим чередованием чётной и нечётной недели.</p></div><button className="primary" onClick={() => { resetForm(); setShowForm(true); }}><Plus size={17}/> Добавить занятие</button></div>
          <section className="panel schedule-week-panel">
            <div className="schedule-week-top"><div><small>АВТОМАТИЧЕСКИЙ РЕЖИМ</small><h2>{weekLabel(currentWeek)}</h2><p>Текущая неделя определяется по календарю.</p></div><span className="schedule-auto"><CalendarDays size={15}/> Авто</span></div>
            <div className="schedule-week-switch"><button className={weekType === 'odd' ? 'selected' : ''} onClick={() => setWeekType('odd')}>Нечётная</button><button className={weekType === 'even' ? 'selected' : ''} onClick={() => setWeekType('even')}>Чётная</button></div>
          </section>
          <div className="schedule-days">{weekdays.map(day => <button key={day.value} className={weekday === day.value ? 'schedule-day selected' : 'schedule-day'} onClick={() => setWeekday(day.value)}>{day.label}</button>)}</div>
          {error && <p className="subject-message error">{error}</p>}{notice && <p className="subject-message">{notice}</p>}
          {showForm && <section className="panel task-form-panel">
            <div className="panel-head"><div><small>{editingId ? 'ИЗМЕНЕНИЕ ЗАНЯТИЯ' : 'НОВОЕ ЗАНЯТИЕ'}</small><h2>{editingId ? 'Редактировать занятие' : 'Добавить занятие'}</h2></div><button className="link" type="button" onClick={resetForm}><X size={14}/> Закрыть</button></div>
            <form onSubmit={saveLesson}>
              <label className="subject-label">Предмет<select className="subject-input" value={subjectId} onChange={event => setSubjectId(event.target.value)} required><option value="">Выбери предмет</option>{subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label>
              <div className="task-form-grid"><label className="subject-label">День недели<select className="subject-input" value={weekday} onChange={event => setWeekday(Number(event.target.value))}>{weekdays.map(day => <option key={day.value} value={day.value}>{day.label}</option>)}</select></label><label className="subject-label">Тип занятия<select className="subject-input" value={lessonType} onChange={event => setLessonType(event.target.value)}><option>Лекция</option><option>Практика</option><option>Лабораторная</option><option>Семинар</option></select></label></div>
              <label className="subject-label">Время пары<select className="subject-input" value={timePreset} onChange={event => choosePreset(event.target.value)}>{standardTimes.map((item, index) => <option key={item.start} value={String(index)}>{item.label}</option>)}<option value="custom">Другое время</option></select></label>
              <div className="task-form-grid"><label className="subject-label">Начало<input className="subject-input" type="time" value={startTime} onChange={event => { setStartTime(event.target.value); setTimePreset('custom'); }} required /></label><label className="subject-label">Окончание<input className="subject-input" type="time" value={endTime} onChange={event => { setEndTime(event.target.value); setTimePreset('custom'); }} required /></label></div>
              <label className="subject-label">Неделя<select className="subject-input" value={lessonWeek} onChange={event => setLessonWeek(event.target.value as typeof lessonWeek)}><option value="all">Каждую неделю</option><option value="odd">Только нечётная</option><option value="even">Только чётная</option></select></label>
              <label className="subject-label">Аудитория (необязательно)<input className="subject-input" value={room} onChange={event => setRoom(event.target.value)} placeholder="Например, 305" /></label>
              <label className="subject-label">Заметки (необязательно)<textarea className="subject-input task-description" value={notes} onChange={event => setNotes(event.target.value)} rows={2} placeholder="Дополнительная информация" /></label>
              <div className="subject-actions"><button className="primary" type="submit" disabled={saving}><Check size={16}/>{saving ? 'Сохраняю…' : 'Сохранить занятие'}</button>{editingId && <button className="link" type="button" onClick={resetForm}>Отмена</button>}</div>
            </form>
          </section>}
          <section className="panel" style={{marginTop:15}}>
            <div className="panel-head"><div><small>{weekLabel(weekType).toUpperCase()}</small><h2>{weekdays.find(day => day.value === weekday)?.label}</h2></div><span className="subject-count">{visibleLessons.length} занятий</span></div>
            {loading ? <p className="empty">Загружаю расписание…</p> : visibleLessons.length === 0 ? <p className="empty">На этот день занятий пока нет. Добавь первую пару.</p> : visibleLessons.map(lesson => (
              <article className="schedule-lesson-row" key={lesson.id}><div className="schedule-lesson-time"><b>{timeText(lesson.start_time)}</b><span>{timeText(lesson.end_time)}</span></div><div className="schedule-lesson-copy"><b>{subjectName(lesson.subject_id)}</b><span>{lesson.lesson_type || 'Занятие'}{lesson.room ? ' · Ауд. ' + lesson.room : ''}{lesson.week_type !== 'all' ? ' · ' + (lesson.week_type === 'even' ? 'Чётная' : 'Нечётная') + ' неделя' : ''}</span>{lesson.notes && <p>{lesson.notes}</p>}</div><button className="subject-icon-button" aria-label="Редактировать занятие" onClick={() => editLesson(lesson)}><Pencil size={15}/></button><button className="subject-icon-button danger" aria-label="Удалить занятие" onClick={() => void deleteLesson(lesson.id)}><Trash2 size={15}/></button></article>
            ))}
          </section>
          <p className="footnote"><Clock3 size={14}/> Стандартное время пар: 09:00–10:20, 10:30–11:50, 12:10–13:30. При необходимости можно задать другое время.</p>
        </div>
      </section>
    </main>
  );
}
