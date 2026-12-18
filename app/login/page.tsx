'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const supabase = createClient();
      if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin + '/auth/callback' },
        });
        if (error) throw error;
        setMessage('Аккаунт создан. Проверь почту, чтобы подтвердить адрес, если подтверждение включено.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.href = '/';
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Не удалось выполнить запрос.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{minHeight:'100vh',display:'grid',placeItems:'center',background:'#0a101b',color:'#edf3fc',fontFamily:'Arial,sans-serif',padding:20}}>
      <form onSubmit={submit} style={{width:'min(420px,100%)',padding:28,border:'1px solid #243247',borderRadius:16,background:'#131e2e'}}>
        <p style={{fontSize:11,letterSpacing:2,color:'#91bfff'}}>MATVEY STUDY</p>
        <h1 style={{fontSize:28,marginBottom:8}}>{mode === 'login' ? 'Вход в аккаунт' : 'Создать аккаунт'}</h1>
        <p style={{color:'#8291a8',fontSize:13}}>Личное учебное пространство</p>
        <label style={{display:'block',marginTop:22,fontSize:12}}>Email
          <input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} style={field}/>
        </label>
        <label style={{display:'block',marginTop:14,fontSize:12}}>Пароль
          <input required minLength={6} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e=>setPassword(e.target.value)} style={field}/>
        </label>
        <button disabled={busy} style={{width:'100%',marginTop:20,padding:12,border:0,borderRadius:8,background:'#91bfff',color:'#0a1728',fontWeight:700,cursor:'pointer'}}>{busy ? 'Подождите…' : mode === 'login' ? 'Войти' : 'Зарегистрироваться'}</button>
        {message && <p role="status" style={{fontSize:12,lineHeight:1.5,color:'#b8c9df'}}>{message}</p>}
        <button type="button" onClick={()=>{setMode(mode === 'login' ? 'signup' : 'login');setMessage('');}} style={{display:'block',margin:'18px auto 0',border:0,background:'none',color:'#91bfff',cursor:'pointer'}}>{mode === 'login' ? 'Создать новый аккаунт' : 'Уже есть аккаунт? Войти'}</button>
        <Link href="/" style={{display:'block',textAlign:'center',marginTop:18,color:'#8291a8',fontSize:12}}>← На главную</Link>
      </form>
    </main>
  );
}

const field: React.CSSProperties = {display:'block',width:'100%',boxSizing:'border-box',marginTop:7,padding:12,border:'1px solid #2a3d56',borderRadius:8,background:'#0b1524',color:'#fff'};
