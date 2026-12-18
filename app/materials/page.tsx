'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { ArrowLeft, BookOpen, CalendarDays, Download, FileText, GraduationCap, BrainCircuit, LayoutDashboard, ListTodo, Plus, Trash2, Upload } from 'lucide-react';

type Subject = { id: string; name: string };
type Material = { id: string; title: string; subject_id: string | null; storage_path: string; mime_type: string | null; created_at: string };

export default function MaterialsPage() {
  const supabase = useMemo(() => createClient(), []);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true); setError('');
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { setError('Сессия не найдена. Войди в аккаунт.'); setLoading(false); return; }
    const [m, s] = await Promise.all([
      supabase.from('materials').select('id, title, subject_id, storage_path, mime_type, created_at').order('created_at', { ascending: false }),
      supabase.from('subjects').select('id, name').order('name')
    ]);
    if (m.error) setError('Не удалось загрузить материалы: ' + m.error.message);
    else setMaterials((m.data ?? []) as Material[]);
    if (s.error) setError('Не удалось загрузить предметы: ' + s.error.message);
    else setSubjects(s.data ?? []);
    setLoading(false);
  }, [supabase]);

  useEffect(() => { void loadData(); }, [loadData]);

  async function uploadMaterial(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || !title.trim()) return;
    if (file.size > 50 * 1024 * 1024) { setError('Максимальный размер файла — 50 МБ.'); return; }
    setSaving(true); setError(''); setNotice('');
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { setError('Сначала войди в аккаунт.'); setSaving(false); return; }
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = user.id + '/' + crypto.randomUUID() + '-' + safeName;
    const { error: storageError } = await supabase.storage.from('materials').upload(path, file, { upsert: false, contentType: file.type || undefined });
    if (storageError) { setError('Не удалось загрузить файл: ' + storageError.message); setSaving(false); return; }
    const { error: insertError } = await supabase.from('materials').insert({
      user_id: user.id, subject_id: subjectId || null, title: title.trim(), storage_path: path, mime_type: file.type || null
    });
    if (insertError) {
      await supabase.storage.from('materials').remove([path]);
      setError('Файл загружен, но запись не сохранилась: ' + insertError.message);
    } else {
      setTitle(''); setSubjectId(''); setFile(null);
      const input = document.getElementById('material-file') as HTMLInputElement | null;
      if (input) input.value = '';
      setNotice('Материал загружен и сохранён.');
      await loadData();
    }
    setSaving(false);
  }

  async function downloadMaterial(item: Material) {
    setError('');
    const { data, error: signedError } = await supabase.storage.from('materials').createSignedUrl(item.storage_path, 60);
    if (signedError || !data?.signedUrl) { setError('Не удалось открыть файл: ' + (signedError?.message ?? 'ссылка недоступна')); return; }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  async function deleteMaterial(item: Material) {
    if (!window.confirm('Удалить этот материал и файл?')) return;
    setError('');
    const { error: storageError } = await supabase.storage.from('materials').remove([item.storage_path]);
    if (storageError) { setError('Не удалось удалить файл: ' + storageError.message); return; }
    const { error: rowError } = await supabase.from('materials').delete().eq('id', item.id);
    if (rowError) { setError('Файл удалён, но запись не удалось удалить: ' + rowError.message); return; }
    setMaterials(old => old.filter(x => x.id !== item.id));
    setNotice('Материал удалён.');
  }

  const subjectName = (id: string | null) => subjects.find(s => s.id === id)?.name ?? 'Без предмета';
  const visible = materials.filter(m => filter === 'all' || m.subject_id === filter);
  const formatDate = (value: string) => new Date(value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });

  return <main className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><GraduationCap /></div><div><b>MATVEY STUDY</b><span>PERSONAL ACADEMIC OS</span></div></div>
      <div className="profile"><div className="avatar">M</div><div><b>Матвей</b><span>НУ «ОМА» · группа 1207</span></div><i className="online"/></div>
      <p className="nav-label">РАБОЧЕЕ ПРОСТРАНСТВО</p>
      <nav>
        <Link className="nav-item" href="/"><LayoutDashboard size={18}/>Обзор</Link>
        <Link className="nav-item" href="/schedule"><CalendarDays size={18}/>Расписание</Link>
        <Link className="nav-item" href="/subjects"><BookOpen size={18}/>Предметы</Link>
        <Link className="nav-item" href="/tasks"><ListTodo size={18}/>Задания</Link>
        <span className="nav-item active"><FileText size={18}/>Материалы</span>
      </nav>
    </aside>
    <section className="content">
      <header className="topbar"><span>ЛИЧНОЕ ПРОСТРАНСТВО　/　МАТЕРИАЛЫ</span><Link href="/" className="link"><ArrowLeft size={14} style={{display:'inline',verticalAlign:'middle'}}/> На главную</Link></header>
      <div className="page">
        <div className="welcome"><div><div className="eyebrow">● ТВОЯ УЧЁБА ПОД КОНТРОЛЕМ</div><h1>Учебные материалы</h1><p>Конспекты, PDF и презентации, собранные по предметам.</p></div></div>
        <section className="panel material-form">
          <div className="panel-head"><div><small>ЛИЧНАЯ БИБЛИОТЕКА</small><h2>Загрузить материал</h2></div><Upload size={19}/></div>
          <form onSubmit={uploadMaterial}>
            <label className="subject-label">Название материала<input className="subject-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="Например, Конспект лекции № 2" required/></label>
            <label className="subject-label">Предмет<select className="subject-input" value={subjectId} onChange={e => setSubjectId(e.target.value)}><option value="">Без предмета</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
            <label className="subject-label">Файл<input id="material-file" className="subject-input" type="file" onChange={e => setFile(e.target.files?.[0] ?? null)} required/></label>
            <p className="material-hint">До 50 МБ на файл. Файлы доступны только в твоём аккаунте.</p>
            <button className="primary" type="submit" disabled={saving || !file}><Plus size={16}/>{saving ? 'Загружаю…' : 'Загрузить материал'}</button>
          </form>
        </section>
        {error && <p className="subject-message error">{error}</p>}{notice && <p className="subject-message">{notice}</p>}
        <section className="panel material-list">
          <div className="panel-head"><div><small>SUPABASE STORAGE</small><h2>Мои файлы</h2></div><select className="task-filter" value={filter} onChange={e => setFilter(e.target.value)}><option value="all">Все предметы</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          {loading ? <p className="empty">Загружаю материалы…</p> : visible.length === 0 ? <p className="empty">Материалов пока нет. Загрузи первый файл.</p> : visible.map(item => <article className="material-row" key={item.id}><div className="subject-symbol"><FileText size={17}/></div><div className="material-copy"><b>{item.title}</b><span>{subjectName(item.subject_id)} · {formatDate(item.created_at)}</span><small>{item.storage_path.split('/').slice(1).join('/').replace(/^[^/]+-/, '')}</small></div><button className="subject-icon-button" aria-label="Скачать материал" onClick={() => void downloadMaterial(item)}><Download size={15}/></button><button className="subject-icon-button danger" aria-label="Удалить материал" onClick={() => void deleteMaterial(item)}><Trash2 size={15}/></button></article>)}
        </section>
      </div>
    </section>
  </main>;
}
