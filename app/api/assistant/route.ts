import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

type ChatMessage = { role: 'user' | 'assistant'; content: string };

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: 'Сессия истекла. Войди в аккаунт заново.' }, { status: 401 });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: 'AI ещё не настроен: добавь GEMINI_API_KEY в переменные окружения Vercel.' }, { status: 503 });

    const body = await request.json();
    const messages = Array.isArray(body.messages) ? body.messages as ChatMessage[] : [];
    const safeMessages = messages
      .filter((item) => item && (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string')
      .slice(-12)
      .map((item) => ({ role: item.role, content: item.content.slice(0, 4000) }));
    if (!safeMessages.length || safeMessages[safeMessages.length - 1].role !== 'user') {
      return NextResponse.json({ error: 'Напиши сообщение, чтобы начать диалог.' }, { status: 400 });
    }

    const [subjectsResult, tasksResult, lessonsResult, materialsResult] = await Promise.all([
      supabase.from('subjects').select('name, teacher').order('name'),
      supabase.from('tasks').select('title, description, due_at, status, priority').order('due_at', { ascending: true, nullsFirst: false }).limit(40),
      supabase.from('lessons').select('weekday, start_time, end_time, week_type, lesson_type, room, notes').order('weekday').order('start_time').limit(60),
      supabase.from('materials').select('title, mime_type, created_at').order('created_at', { ascending: false }).limit(40),
    ]);

    const context = {
      student: 'Матвей, студент 2 курса, факультет навигации, НУ «ОМА», группа 1207.',
      subjects: subjectsResult.data ?? [],
      tasks: tasksResult.data ?? [],
      lessons: lessonsResult.data ?? [],
      materials: materialsResult.data ?? [],
      note: 'Материалы здесь представлены только названиями и метаданными. Содержимое загруженных файлов помощнику пока не передаётся.',
    };

    const instructions = `Ты — Matvey AI, учебный помощник персональной системы Matvey Study. Общайся на русском, если пользователь не просит другой язык. Отвечай понятно, честно и по делу; сложные темы объясняй пошагово, особенно связанные с судовождением и морским образованием. Помогай планировать учёбу, разбирать задания и готовиться к экзаменам. Используй контекст аккаунта только для ответа этому пользователю. Не выдумывай расписание, дедлайны, преподавателей или содержимое файлов. Если данных недостаточно — прямо скажи об этом и попроси добавить их в соответствующий раздел. У тебя нет доступа к содержимому файлов, только к их названиям и метаданным. Не утверждай, что изменил или сохранил данные сайта: сейчас ты только консультируешь. Если просят выполнить действие в приложении, объясни, где его сделать.

Актуальный контекст Matvey Study (данные текущего авторизованного пользователя):
${JSON.stringify(context)}`;

    const apiResponse = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      {
        method: 'POST',
        headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: instructions }] },
          contents: safeMessages.map((item) => ({
            role: item.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: item.content }],
          })),
          generationConfig: { maxOutputTokens: 1200 },
        }),
      }
    );

    const result = await apiResponse.json();
    if (!apiResponse.ok) {
      const message = typeof result?.error?.message === 'string' ? result.error.message : 'Не удалось получить ответ от Gemini.';
      return NextResponse.json({ error: message }, { status: apiResponse.status >= 500 ? 502 : 400 });
    }

    const reply = Array.isArray(result.candidates?.[0]?.content?.parts)
      ? result.candidates[0].content.parts
          .filter((part: { text?: string }) => typeof part.text === 'string')
          .map((part: { text: string }) => part.text)
          .join('\n')
      : '';
    if (!reply) return NextResponse.json({ error: 'Gemini вернул пустой ответ. Попробуй ещё раз.' }, { status: 502 });
    return NextResponse.json({ reply });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Внутренняя ошибка сервера.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
