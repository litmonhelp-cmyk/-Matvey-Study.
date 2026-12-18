'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, BrainCircuit, CalendarDays, FileText, GraduationCap, LayoutDashboard, ListTodo, Send, Sparkles, User } from 'lucide-react';

type Message = { role: 'user' | 'assistant'; content: string };

const suggestions = [
  'Объясни, как работает правило расхождения судов.',
  'Помоги составить план подготовки к экзаменам.',
  'Какие задания требуют внимания в первую очередь?',
];

export default function AssistantPage() {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: 'Привет! Я Matvey AI — твой учебный помощник. Я могу помочь разобраться в морских дисциплинах, спланировать подготовку и посмотреть на твои задания и расписание. С чего начнём?' },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, sending]);

  async function sendMessage(event?: FormEvent, text?: string) {
    event?.preventDefault();
    const content = (text ?? input).trim();
    if (!content || sending) return;
    const nextMessages: Message[] = [...messages, { role: 'user', content }];
    setMessages(nextMessages);
    setInput('');
    setError('');
    setSending(true);
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: nextMessages.filter((message, index) => index > 0 || message.role === 'user') }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Не удалось отправить сообщение.');
      setMessages(current => [...current, { role: 'assistant', content: data.reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Произошла ошибка. Попробуй ещё раз.');
    } finally {
      setSending(false);
    }
  }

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
        <Link className="nav-item" href="/materials"><FileText size={18}/>Материалы</Link>
        <span className="nav-item active"><BrainCircuit size={18}/>AI-помощник</span>
      </nav>
    </aside>
    <section className="content">
      <header className="topbar"><span>ЛИЧНОЕ ПРОСТРАНСТВО　/　MATVEY AI</span><Link href="/" className="link"><ArrowLeft size={14} style={{display:'inline',verticalAlign:'middle'}}/> На главную</Link></header>
      <div className="page assistant-page">
        <div className="welcome"><div><div className="eyebrow">● AI ДЛЯ ТВОЕЙ УЧЁБЫ</div><h1>Matvey AI</h1><p>Помощник, который учитывает данные твоего учебного пространства.</p></div><span className="assistant-status"><i/> Учебный режим</span></div>
        <section className="panel assistant-chat">
          <div className="assistant-chat-head"><div className="assistant-avatar"><Sparkles size={20}/></div><div><b>Matvey AI</b><span>Предметы, задания и расписание подключены</span></div></div>
          <div className="assistant-messages">
            {messages.map((message, index) => <div className={'assistant-message ' + message.role} key={index}><div className="assistant-message-icon">{message.role === 'assistant' ? <Sparkles size={15}/> : <User size={15}/>}</div><div className="assistant-bubble">{message.content}</div></div>)}
            {sending && <div className="assistant-message assistant"><div className="assistant-message-icon"><Sparkles size={15}/></div><div className="assistant-bubble assistant-typing">Думаю над ответом…</div></div>}
            <div ref={bottomRef}/>
          </div>
          {error && <p className="subject-message error">{error}</p>}
          {messages.length === 1 && <div className="assistant-suggestions">{suggestions.map(item => <button type="button" key={item} onClick={() => void sendMessage(undefined, item)}>{item}</button>)}</div>}
          <form className="assistant-composer" onSubmit={event => void sendMessage(event)}>
            <textarea value={input} onChange={event => setInput(event.target.value)} placeholder="Напиши вопрос по учёбе…" rows={2} maxLength={4000} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendMessage(); } }}/>
            <button className="primary assistant-send" type="submit" disabled={sending || !input.trim()} aria-label="Отправить сообщение"><Send size={17}/></button>
          </form>
          <p className="assistant-disclaimer">AI может ошибаться. Проверяй важные учебные и навигационные сведения по официальным материалам и указаниям преподавателя.</p>
        </section>
      </div>
    </section>
  </main>;
}
