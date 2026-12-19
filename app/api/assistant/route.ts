import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

type ChatMessage = { role: 'user' | 'assistant'; content: string };
type JsonObject = Record<string, unknown>;

const functionDeclarations = [
  {
    name: 'create_task',
    description: 'Создать новое учебное задание в Matvey Study. Вызывай только когда пользователь прямо попросил добавить/создать задание и все обязательные сведения известны.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING', description: 'Краткое название задания.' },
        description: { type: 'STRING', description: 'Подробности задания, если указаны.' },
        subject_name: { type: 'STRING', description: 'Точное или однозначное название предмета из списка пользователя.' },
        due_at: { type: 'STRING', description: 'Дедлайн в ISO 8601 с часовым поясом. Не выдумывай; опусти, если срок не указан.' },
        priority: { type: 'STRING', enum: ['low', 'normal', 'high'] },
      },
      required: ['title'],
    },
  },
  {
    name: 'set_task_status',
    description: 'Изменить статус существующего задания. Вызывай только по прямой просьбе пользователя и только если задание однозначно определено.',
    parameters: {
      type: 'OBJECT',
      properties: {
        task_id: { type: 'STRING', description: 'ID задания из контекста, если известен.' },
        title: { type: 'STRING', description: 'Точное название задания, если ID неизвестен.' },
        status: { type: 'STRING', enum: ['todo', 'doing', 'done'] },
      },
      required: ['status'],
    },
  },
  {
    name: 'update_task',
    description: 'Редактировать существующее задание. Вызывай только по прямой просьбе пользователя и когда задание однозначно определено по task_id или точному title. Передавай только поля, которые пользователь попросил изменить.',
    parameters: {
      type: 'OBJECT',
      properties: {
        task_id: { type: 'STRING', description: 'ID задания из контекста.' },
        title_match: { type: 'STRING', description: 'Точное текущее название задания, если ID неизвестен.' },
        new_title: { type: 'STRING', description: 'Новое название.' },
        description: { type: 'STRING', description: 'Новое описание; пустая строка очищает описание.' },
        subject_name: { type: 'STRING', description: 'Новое название предмета из списка.' },
        clear_subject: { type: 'BOOLEAN', description: 'Убрать привязку к предмету, если пользователь прямо попросил.' },
        due_at: { type: 'STRING', description: 'Новый дедлайн в ISO 8601 с часовым поясом.' },
        clear_due_at: { type: 'BOOLEAN', description: 'Убрать дедлайн, если пользователь прямо попросил.' },
        priority: { type: 'STRING', enum: ['low', 'normal', 'high'] },
      },
      required: [],
    },
  },
  {
    name: 'update_lesson',
    description: 'Редактировать существующее занятие. Вызывай только по прямой просьбе пользователя. Однозначно определи занятие по lesson_id из контекста либо по current_subject_name, weekday и current_start_time. Передавай только изменяемые поля.',
    parameters: {
      type: 'OBJECT',
      properties: {
        lesson_id: { type: 'STRING', description: 'ID существующего занятия из контекста.' },
        current_subject_name: { type: 'STRING', description: 'Текущий предмет занятия для поиска, если ID неизвестен.' },
        weekday: { type: 'INTEGER', description: 'Текущий день занятия для поиска (1 понедельник — 5 пятница); также используется как новый день, если меняется.' },
        current_start_time: { type: 'STRING', description: 'Текущее время начала HH:MM для точного поиска, если ID неизвестен.' },
        subject_name: { type: 'STRING', description: 'Новый предмет, если меняется.' },
        new_weekday: { type: 'INTEGER', description: 'Новый день недели: 1 понедельник — 5 пятница.' },
        start_time: { type: 'STRING', description: 'Новое время начала HH:MM.' },
        end_time: { type: 'STRING', description: 'Новое время окончания HH:MM.' },
        week_type: { type: 'STRING', enum: ['all', 'odd', 'even'] },
        lesson_type: { type: 'STRING', description: 'Новый тип занятия, например Лекция или Практика.' },
        room: { type: 'STRING', description: 'Новая аудитория; пустая строка очищает поле.' },
        notes: { type: 'STRING', description: 'Новые заметки; пустая строка очищает поле.' },
      },
      required: [],
    },
  },
  {
    name: 'delete_task',
    description: 'Удалить существующее задание ТОЛЬКО после явного подтверждения пользователя точной фразой «УДАЛИТЬ ЗАДАНИЕ <task_id>». Сначала найди запись однозначно и попроси пользователя отправить эту фразу. Не вызывай инструмент до получения точной фразы.',
    parameters: {
      type: 'OBJECT',
      properties: {
        task_id: { type: 'STRING', description: 'ID задания из контекста.' },
      },
      required: ['task_id'],
    },
  },
  {
    name: 'delete_lesson',
    description: 'Удалить существующее занятие ТОЛЬКО после явного подтверждения пользователя точной фразой «УДАЛИТЬ ЗАНЯТИЕ <lesson_id>». Сначала найди запись однозначно и попроси пользователя отправить эту фразу. Не вызывай инструмент до получения точной фразы.',
    parameters: {
      type: 'OBJECT',
      properties: {
        lesson_id: { type: 'STRING', description: 'ID занятия из контекста.' },
      },
      required: ['lesson_id'],
    },
  },
  {
    name: 'create_lesson',
    description: 'Добавить занятие в расписание. Вызывай только по прямой просьбе пользователя, если предмет, день и время известны.',
    parameters: {
      type: 'OBJECT',
      properties: {
        subject_name: { type: 'STRING', description: 'Название предмета из списка.' },
        weekday: { type: 'INTEGER', description: 'День недели: 1 понедельник, 2 вторник, 3 среда, 4 четверг, 5 пятница.' },
        start_time: { type: 'STRING', description: 'Время начала HH:MM.' },
        end_time: { type: 'STRING', description: 'Время окончания HH:MM.' },
        week_type: { type: 'STRING', enum: ['all', 'odd', 'even'] },
        lesson_type: { type: 'STRING', description: 'Например: Лекция, Практика, Лабораторная, Семинар.' },
        room: { type: 'STRING' },
        notes: { type: 'STRING' },
      },
      required: ['subject_name', 'weekday', 'start_time', 'end_time'],
    },
  },
];

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

async function executeFunction(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  name: string,
  args: JsonObject,
  confirmationText: string,
): Promise<JsonObject> {
  if (name === 'create_task') {
    const title = asString(args.title);
    if (!title) return { ok: false, message: 'Не указано название задания.' };
    const subjectName = asString(args.subject_name);
    let subjectId: string | null = null;
    if (subjectName) {
      const { data: subjects, error } = await supabase.from('subjects').select('id, name').ilike('name', subjectName).limit(2);
      if (error) return { ok: false, message: 'Не удалось проверить предмет: ' + error.message };
      if (!subjects?.length) return { ok: false, message: 'Предмет «' + subjectName + '» не найден. Сначала уточни название или добавь предмет.' };
      if (subjects.length > 1) return { ok: false, message: 'Нашлось несколько совпадений для предмета «' + subjectName + '». Уточни название.' };
      subjectId = subjects[0].id;
    }
    const dueAt = asString(args.due_at);
    if (dueAt && Number.isNaN(Date.parse(dueAt))) return { ok: false, message: 'Дата дедлайна передана в неверном формате. Уточни дату и время.' };
    const requestedPriority = asString(args.priority);
    const priority = (['low', 'normal', 'high'].includes(requestedPriority) ? requestedPriority : 'normal') as 'low' | 'normal' | 'high';
    const { data, error } = await supabase.from('tasks').insert({
      user_id: userId,
      title,
      description: asString(args.description) || null,
      subject_id: subjectId,
      due_at: dueAt || null,
      priority,
    }).select('id, title, due_at, status').single();
    if (error) return { ok: false, message: 'Не удалось сохранить задание: ' + error.message };
    return { ok: true, message: 'Задание добавлено и сохранено.', task: data };
  }

  if (name === 'set_task_status') {
    const taskId = asString(args.task_id);
    const title = asString(args.title);
    const status = asString(args.status);
    if (!['todo', 'doing', 'done'].includes(status)) return { ok: false, message: 'Неизвестный статус задания.' };
    let query = supabase.from('tasks').select('id, title').limit(2);
    if (taskId) query = query.eq('id', taskId);
    else if (title) query = query.ilike('title', title);
    else return { ok: false, message: 'Не удалось определить задание. Укажи его название.' };
    const { data: matches, error: findError } = await query;
    if (findError) return { ok: false, message: 'Не удалось найти задание: ' + findError.message };
    if (!matches?.length) return { ok: false, message: 'Такое задание не найдено.' };
    if (matches.length > 1) return { ok: false, message: 'Нашлось несколько заданий с таким названием. Уточни, какое именно.' };
    const { error } = await supabase.from('tasks').update({ status }).eq('id', matches[0].id);
    if (error) return { ok: false, message: 'Не удалось изменить статус: ' + error.message };
    const labels: Record<string, string> = { todo: 'к выполнению', doing: 'в процессе', done: 'выполнено' };
    return { ok: true, message: 'Статус задания «' + matches[0].title + '» изменён: ' + labels[status] + '.' };
  }

  if (name === 'update_task') {
    const taskId = asString(args.task_id);
    const titleMatch = asString(args.title_match);
    if (!taskId && !titleMatch) return { ok: false, message: 'Не удалось определить задание. Укажи его название.' };
    let findQuery = supabase.from('tasks').select('id, title').limit(2);
    if (taskId) findQuery = findQuery.eq('id', taskId);
    else findQuery = findQuery.ilike('title', titleMatch);
    const { data: matches, error: findError } = await findQuery;
    if (findError) return { ok: false, message: 'Не удалось найти задание: ' + findError.message };
    if (!matches?.length) return { ok: false, message: 'Такое задание не найдено.' };
    if (matches.length > 1) return { ok: false, message: 'Нашлось несколько заданий с таким названием. Уточни, какое именно.' };

    const patch: Record<string, unknown> = {};
    if (typeof args.new_title === 'string') {
      const value = asString(args.new_title);
      if (!value) return { ok: false, message: 'Название задания не может быть пустым.' };
      patch.title = value;
    }
    if (typeof args.description === 'string') patch.description = asString(args.description) || null;
    if (args.clear_subject === true) patch.subject_id = null;
    else if (typeof args.subject_name === 'string' && asString(args.subject_name)) {
      const { data: subjects, error } = await supabase.from('subjects').select('id, name').ilike('name', asString(args.subject_name)).limit(2);
      if (error) return { ok: false, message: 'Не удалось проверить предмет: ' + error.message };
      if (!subjects?.length) return { ok: false, message: 'Предмет «' + asString(args.subject_name) + '» не найден.' };
      if (subjects.length > 1) return { ok: false, message: 'Нашлось несколько совпадений для предмета. Уточни название.' };
      patch.subject_id = subjects[0].id;
    }
    if (args.clear_due_at === true) patch.due_at = null;
    else if (typeof args.due_at === 'string' && asString(args.due_at)) {
      const dueAt = asString(args.due_at);
      if (Number.isNaN(Date.parse(dueAt))) return { ok: false, message: 'Дата дедлайна передана в неверном формате.' };
      patch.due_at = dueAt;
    }
    if (typeof args.priority === 'string') {
      const priority = asString(args.priority);
      if (!['low', 'normal', 'high'].includes(priority)) return { ok: false, message: 'Неизвестный приоритет.' };
      patch.priority = priority;
    }
    if (!Object.keys(patch).length) return { ok: false, message: 'Не указано, что именно нужно изменить.' };
    const { data, error } = await supabase.from('tasks').update(patch).eq('id', matches[0].id).select('id, title, description, subject_id, due_at, priority').single();
    if (error) return { ok: false, message: 'Не удалось обновить задание: ' + error.message };
    return { ok: true, message: 'Задание обновлено.', task: data };
  }

  if (name === 'update_lesson') {
    const lessonId = asString(args.lesson_id);
    const currentSubjectName = asString(args.current_subject_name);
    const currentStartTime = asString(args.current_start_time);
    const currentWeekday = Number(args.weekday);
    if (!lessonId && (!currentSubjectName || !Number.isInteger(currentWeekday) || currentWeekday < 1 || currentWeekday > 5 || !/^([01]\d|2[0-3]):[0-5]\d$/.test(currentStartTime))) {
      return { ok: false, message: 'Не удалось однозначно определить занятие. Нужны его ID или текущие предмет, день и время начала.' };
    }
    let findQuery = supabase.from('lessons').select('id, subject_id, weekday, start_time, end_time').limit(2);
    if (lessonId) findQuery = findQuery.eq('id', lessonId);
    else {
      const { data: currentSubjects, error: currentSubjectError } = await supabase.from('subjects').select('id, name').ilike('name', currentSubjectName).limit(2);
      if (currentSubjectError) return { ok: false, message: 'Не удалось проверить текущий предмет: ' + currentSubjectError.message };
      if (!currentSubjects?.length) return { ok: false, message: 'Текущий предмет «' + currentSubjectName + '» не найден.' };
      if (currentSubjects.length > 1) return { ok: false, message: 'Название текущего предмета неоднозначно.' };
      findQuery = findQuery.eq('subject_id', currentSubjects[0].id).eq('weekday', currentWeekday).eq('start_time', currentStartTime);
    }
    const { data: matches, error: findError } = await findQuery;
    if (findError) return { ok: false, message: 'Не удалось найти занятие: ' + findError.message };
    if (!matches?.length) return { ok: false, message: 'Такое занятие не найдено.' };
    if (matches.length > 1) return { ok: false, message: 'Нашлось несколько подходящих занятий. Уточни, какое именно.' };

    const patch: Record<string, unknown> = {};
    if (typeof args.subject_name === 'string' && asString(args.subject_name)) {
      const { data: subjects, error } = await supabase.from('subjects').select('id, name').ilike('name', asString(args.subject_name)).limit(2);
      if (error) return { ok: false, message: 'Не удалось проверить новый предмет: ' + error.message };
      if (!subjects?.length) return { ok: false, message: 'Предмет «' + asString(args.subject_name) + '» не найден.' };
      if (subjects.length > 1) return { ok: false, message: 'Нашлось несколько совпадений для нового предмета.' };
      patch.subject_id = subjects[0].id;
    }
    if (args.new_weekday !== undefined) {
      const value = Number(args.new_weekday);
      if (!Number.isInteger(value) || value < 1 || value > 5) return { ok: false, message: 'День недели должен быть от 1 до 5.' };
      patch.weekday = value;
    }
    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (args.start_time !== undefined) {
      const value = asString(args.start_time);
      if (!timePattern.test(value)) return { ok: false, message: 'Новое время начала должно быть в формате HH:MM.' };
      patch.start_time = value;
    }
    if (args.end_time !== undefined) {
      const value = asString(args.end_time);
      if (!timePattern.test(value)) return { ok: false, message: 'Новое время окончания должно быть в формате HH:MM.' };
      patch.end_time = value;
    }
    const nextStart = (patch.start_time as string | undefined) ?? matches[0].start_time.slice(0, 5);
    const nextEnd = (patch.end_time as string | undefined) ?? matches[0].end_time.slice(0, 5);
    if (nextStart >= nextEnd) return { ok: false, message: 'Время окончания должно быть позже времени начала.' };
    if (args.week_type !== undefined) {
      const value = asString(args.week_type);
      if (!['all', 'odd', 'even'].includes(value)) return { ok: false, message: 'Неизвестный тип недели.' };
      patch.week_type = value;
    }
    if (typeof args.lesson_type === 'string' && asString(args.lesson_type)) patch.lesson_type = asString(args.lesson_type);
    if (typeof args.room === 'string') patch.room = asString(args.room) || null;
    if (typeof args.notes === 'string') patch.notes = asString(args.notes) || null;
    if (!Object.keys(patch).length) return { ok: false, message: 'Не указано, что именно нужно изменить.' };
    const { data, error } = await supabase.from('lessons').update(patch).eq('id', matches[0].id).select('id, subject_id, weekday, start_time, end_time, week_type, lesson_type, room, notes').single();
    if (error) return { ok: false, message: 'Не удалось обновить занятие: ' + error.message };
    return { ok: true, message: 'Занятие обновлено.', lesson: data };
  }

  if (name === 'delete_task') {
    const taskId = asString(args.task_id);
    if (!taskId) return { ok: false, message: 'Не удалось определить задание. Ничего не удалено.' };
    if (confirmationText !== 'УДАЛИТЬ ЗАДАНИЕ ' + taskId) {
      return { ok: false, message: 'Удаление не подтверждено. Ничего не удалено. Для подтверждения пользователь должен отправить точную фразу: УДАЛИТЬ ЗАДАНИЕ ' + taskId };
    }
    const { data: task, error: findError } = await supabase.from('tasks').select('id, title').eq('id', taskId).maybeSingle();
    if (findError) return { ok: false, message: 'Не удалось проверить задание: ' + findError.message };
    if (!task) return { ok: false, message: 'Задание не найдено. Ничего не удалено.' };
    const { data: deleted, error } = await supabase.from('tasks').delete().eq('id', taskId).select('id').maybeSingle();
    if (error) return { ok: false, message: 'Не удалось удалить задание: ' + error.message };
    if (!deleted) return { ok: false, message: 'Задание не удалено. Возможно, оно уже отсутствует.' };
    return { ok: true, message: 'Задание «' + task.title + '» удалено.' };
  }

  if (name === 'delete_lesson') {
    const lessonId = asString(args.lesson_id);
    if (!lessonId) return { ok: false, message: 'Не удалось определить занятие. Ничего не удалено.' };
    if (confirmationText !== 'УДАЛИТЬ ЗАНЯТИЕ ' + lessonId) {
      return { ok: false, message: 'Удаление не подтверждено. Ничего не удалено. Для подтверждения пользователь должен отправить точную фразу: УДАЛИТЬ ЗАНЯТИЕ ' + lessonId };
    }
    const { data: lesson, error: findError } = await supabase.from('lessons').select('id, weekday, start_time, end_time, subject_id').eq('id', lessonId).maybeSingle();
    if (findError) return { ok: false, message: 'Не удалось проверить занятие: ' + findError.message };
    if (!lesson) return { ok: false, message: 'Занятие не найдено. Ничего не удалено.' };
    const { data: deleted, error } = await supabase.from('lessons').delete().eq('id', lessonId).select('id').maybeSingle();
    if (error) return { ok: false, message: 'Не удалось удалить занятие: ' + error.message };
    if (!deleted) return { ok: false, message: 'Занятие не удалено. Возможно, оно уже отсутствует.' };
    const { data: subject } = await supabase.from('subjects').select('name').eq('id', lesson.subject_id).maybeSingle();
    return { ok: true, message: 'Занятие «' + (subject?.name ?? 'Без названия') + '» удалено из расписания.' };
  }

  if (name === 'create_lesson') {
    const subjectName = asString(args.subject_name);
    const weekday = Number(args.weekday);
    const startTime = asString(args.start_time);
    const endTime = asString(args.end_time);
    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!subjectName || !Number.isInteger(weekday) || weekday < 1 || weekday > 5 || !timePattern.test(startTime) || !timePattern.test(endTime) || startTime >= endTime) {
      return { ok: false, message: 'Для занятия нужны корректные предмет, день недели и время. Уточни недостающие данные.' };
    }
    const { data: subjects, error: subjectError } = await supabase.from('subjects').select('id, name').ilike('name', subjectName).limit(2);
    if (subjectError) return { ok: false, message: 'Не удалось проверить предмет: ' + subjectError.message };
    if (!subjects?.length) return { ok: false, message: 'Предмет «' + subjectName + '» не найден. Сначала добавь его в раздел «Предметы».' };
    if (subjects.length > 1) return { ok: false, message: 'Нашлось несколько совпадений для предмета «' + subjectName + '». Уточни название.' };
    const weekType = (['all', 'odd', 'even'].includes(asString(args.week_type)) ? asString(args.week_type) : 'all') as 'all' | 'odd' | 'even';
    const { data, error } = await supabase.from('lessons').insert({
      user_id: userId,
      subject_id: subjects[0].id,
      weekday,
      start_time: startTime,
      end_time: endTime,
      week_type: weekType,
      lesson_type: asString(args.lesson_type) || 'Лекция',
      room: asString(args.room) || null,
      notes: asString(args.notes) || null,
    }).select('id, weekday, start_time, end_time, week_type').single();
    if (error) return { ok: false, message: 'Не удалось сохранить занятие: ' + error.message };
    return { ok: true, message: 'Занятие добавлено в расписание.', lesson: { ...data, subject: subjects[0].name } };
  }

  return { ok: false, message: 'Неизвестное действие.' };
}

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
      supabase.from('subjects').select('id, name, teacher').order('name'),
      supabase.from('tasks').select('id, title, description, due_at, status, priority, subject_id').order('due_at', { ascending: true, nullsFirst: false }).limit(40),
      supabase.from('lessons').select('id, subject_id, weekday, start_time, end_time, week_type, lesson_type, room, notes').order('weekday').order('start_time').limit(60),
      supabase.from('materials').select('title, mime_type, created_at').order('created_at', { ascending: false }).limit(40),
    ]);

    const context = {
      student: 'Матвей, студент 2 курса, факультет навигации, НУ «ОМА», группа 1207.',
      today: new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Kyiv' }) + ' Europe/Kyiv',
      subjects: subjectsResult.data ?? [],
      tasks: tasksResult.data ?? [],
      lessons: lessonsResult.data ?? [],
      materials: materialsResult.data ?? [],
      note: 'Материалы представлены только названиями и метаданными; содержимое файлов помощнику пока не передаётся.',
    };

    const instructions = `Ты — Matvey AI, учебный помощник персональной системы Matvey Study. Общайся на русском, если пользователь не просит другой язык. Отвечай понятно, честно и по делу. Используй только данные текущего авторизованного аккаунта. Не выдумывай расписание, дедлайны, преподавателей или содержимое файлов. Текущая дата и время: ${context.today}. Дни недели для действий: 1 понедельник, 2 вторник, 3 среда, 4 четверг, 5 пятница.
Ты можешь выполнять действия: create_task (добавить задание), set_task_status (изменить статус задания), update_task (редактировать задание), delete_task (удалить задание после подтверждения), create_lesson (добавить занятие), update_lesson (редактировать занятие), delete_lesson (удалить занятие после подтверждения). Вызывай их только когда пользователь прямо просит выполнить действие. Если для действия не хватает обязательных сведений, задай уточняющий вопрос вместо вызова инструмента. Для дедлайна не угадывай дату или время; если пользователь сказал относительную дату вроде «завтра», вычисли её от текущей даты и используй часовой пояс Europe/Kyiv, но не выдумывай время. Для смены статуса убедись, что задание однозначно определено. Удаление заданий и занятий разрешено только в два этапа. Сначала найди запись по ID из контекста, покажи пользователю, что именно будет удалено, и попроси отправить точную фразу подтверждения «УДАЛИТЬ ЗАДАНИЕ <task_id>» или «УДАЛИТЬ ЗАНЯТИЕ <lesson_id>». Не вызывай delete_task/delete_lesson в первом ответе. Вызывай инструмент только если последнее сообщение пользователя в точности совпадает с нужной фразой для выбранного ID; иначе ничего не удаляй и снова запроси подтверждение. Не считай обычное «да», «ок» или «удаляй» подтверждением. Никогда не удаляй неоднозначную запись. Для редактирования задания или занятия используй соответствующий инструмент update_task или update_lesson только по прямой просьбе пользователя. Если пользователь не уточнил, какую именно запись менять, задай вопрос. Передавай только явно запрошенные изменения; не меняй остальные поля. После вызова инструмента сообщи только результат, возвращённый инструментом; никогда не утверждай об успешном сохранении, если инструмент вернул ошибку.
Для создания занятия обязательно нужны предмет, день недели, время начала и окончания. Неделя по умолчанию — all, если пользователь не уточнил чётную или нечётную. Тип занятия по умолчанию — Лекция.
Контекст Matvey Study (данные текущего пользователя):
${JSON.stringify(context)}`;

    let contents: Array<JsonObject> = safeMessages.map((item) => ({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: item.content }],
    }));

    for (let attempt = 0; attempt < 4; attempt++) {
      const apiResponse = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
        {
          method: 'POST',
          headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: instructions }] },
            contents,
            tools: [{ function_declarations: functionDeclarations }],
            tool_config: { function_calling_config: { mode: 'AUTO' } },
            generationConfig: { maxOutputTokens: 1200 },
          }),
        }
      );

      const result = await apiResponse.json();
      if (!apiResponse.ok) {
        const message = typeof result?.error?.message === 'string' ? result.error.message : 'Не удалось получить ответ от Gemini.';
        return NextResponse.json({ error: message }, { status: apiResponse.status >= 500 ? 502 : 400 });
      }

      const parts = result.candidates?.[0]?.content?.parts;
      if (!Array.isArray(parts)) return NextResponse.json({ error: 'Gemini вернул пустой ответ. Попробуй ещё раз.' }, { status: 502 });
      const calls = parts.filter((part: { functionCall?: { name?: string; args?: JsonObject } }) => part.functionCall?.name);
      if (calls.length) {
        contents.push({ role: 'model', parts });
        const responses = [];
        for (const part of calls) {
          const call = part.functionCall as { name: string; args?: JsonObject };
          const actionResult = await executeFunction(supabase, user.id, call.name, call.args ?? {}, safeMessages[safeMessages.length - 1]?.content ?? '');
          responses.push({ functionResponse: { name: call.name, response: actionResult } });
        }
        contents.push({ role: 'user', parts: responses });
        continue;
      }

      const reply = parts
        .filter((part: { text?: string }) => typeof part.text === 'string')
        .map((part: { text: string }) => part.text)
        .join('\n');
      if (!reply) return NextResponse.json({ error: 'Gemini вернул пустой ответ. Попробуй ещё раз.' }, { status: 502 });
      return NextResponse.json({ reply });
    }

    return NextResponse.json({ error: 'Не удалось завершить действие. Попробуй сформулировать запрос короче.' }, { status: 502 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Внутренняя ошибка сервера.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
