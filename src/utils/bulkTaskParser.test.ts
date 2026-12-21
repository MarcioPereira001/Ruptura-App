import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findSimilarExistingTask,
  parseLineByLineBulkText,
  parseSmartBulkText,
} from './bulkTaskParser';
import type { MorningTask } from '../types/miracle';

test('parseSmartBulkText groups multi-line numbered list items instead of splitting every line break into a new task', () => {
  const pasted = `Minha rotina:
1. Yoga matinal guiada (15 min) às 06:30
Fazer alongamento completo e respiração profunda
https://youtu.be/dQw4w9WgXcQ

2. Beber 500ml de água com limão
Logo ao acordar antes do café

3. Leitura técnica 20 minutos
Capítulo sobre arquitetura limpa`;

  const parsed = parseSmartBulkText(pasted, 'smart');
  assert.equal(parsed.length, 3);

  assert.equal(parsed[0].title, 'Yoga matinal guiada (15 min) às 06:30');
  assert.equal(parsed[0].description, 'Fazer alongamento completo e respiração profunda');
  assert.equal(parsed[0].taskFormat, 'video_youtube');
  assert.equal(parsed[0].youtubeVideoId, 'dQw4w9WgXcQ');
  assert.equal(parsed[0].durationMinutes, 15);
  assert.equal(parsed[0].scheduledTime, '06:30');

  assert.equal(parsed[1].title, 'Beber 500ml de água com limão');
  assert.equal(parsed[1].description, 'Logo ao acordar antes do café');
  assert.equal(parsed[1].taskFormat, 'checklist');

  assert.equal(parsed[2].title, 'Leitura técnica 20 minutos');
  assert.equal(parsed[2].description, 'Capítulo sobre arquitetura limpa');
  assert.equal(parsed[2].taskFormat, 'reading');
  assert.equal(parsed[2].durationMinutes, 20);
});

test('parseSmartBulkText groups bullet lists and paragraph-separated blocks cleanly', () => {
  const bullets = `- Treino HIIT 15 min
  Foco em cardio intenso
- Revisar metas financeiras 19:00
  Atualizar planilha do mês`;

  const parsedBullets = parseSmartBulkText(bullets, 'smart');
  assert.equal(parsedBullets.length, 2);
  assert.equal(parsedBullets[0].taskFormat, 'timer_exercise');
  assert.equal(parsedBullets[0].durationMinutes, 15);
  assert.equal(parsedBullets[1].scheduledTime, '19:00');
  assert.equal(parsedBullets[1].lifeArea, 'FINANCAS');

  const paragraphs = `Meditação guiada da tarde
Respirar fundo por 10 minutos
https://www.youtube.com/watch?v=dQw4w9WgXcQ

Escrever no diário de gratidão
Listar 3 vitórias do dia`;

  const parsedParas = parseSmartBulkText(paragraphs, 'smart');
  assert.equal(parsedParas.length, 2);
  assert.equal(parsedParas[0].taskFormat, 'video_youtube');
  assert.equal(parsedParas[0].youtubeVideoId, 'dQw4w9WgXcQ');
  assert.equal(parsedParas[1].taskFormat, 'writing');
});

test('parseSmartBulkText keeps wrapped lowercase continuations and indented lines attached to the same task', () => {
  const wrapped = `Fazer uma caminhada ao ar livre aproveitando o sol da manhã
para melhorar o foco e a disposição do dia
Tomar vitaminas`;

  const parsed = parseSmartBulkText(wrapped, 'smart');
  assert.equal(parsed.length, 2);
  assert.match(parsed[0].title, /Fazer uma caminhada/);
  assert.match(parsed[0].description, /melhorar o foco/);
  assert.equal(parsed[1].title, 'Tomar vitaminas');
});

test('parseLineByLineBulkText extracts time ranges, durations, and findSimilarExistingTask detects duplicates/similar tasks', () => {
  const list = `06:00 - 06:20 Meditação guiada
07:30 Leitura de livro 25 min
18:00 Treino funcional 40 minutos`;

  const parsed = parseLineByLineBulkText(list);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].scheduledTime, '06:00');
  assert.equal(parsed[0].durationMinutes, 20);
  assert.equal(parsed[1].scheduledTime, '07:30');
  assert.equal(parsed[1].durationMinutes, 25);
  assert.equal(parsed[1].taskFormat, 'reading');
  assert.equal(parsed[2].scheduledTime, '18:00');
  assert.equal(parsed[2].durationMinutes, 40);

  const existing: MorningTask[] = [
    {
      id: 't-read',
      userId: 'u1',
      title: 'Leitura Ativa',
      description: '',
      saverType: 'READING',
      fiee: 'INTELECTUAL',
      lifeArea: 'MENTALIDADE',
      goalId: null,
      durationMinutes: 20,
      sixMinDurationSeconds: 60,
      scheduledTime: '06:00',
      priority: 'alta',
      targetMetricLabel: 'páginas',
      targetMetricValue: 10,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      subtasks: [],
      sortOrder: 1,
      isDefaultBookTask: true,
      active: true,
    },
  ];

  const sim = findSimilarExistingTask('07:30 Leitura de livro 25 min', existing);
  assert.ok(sim);
  assert.equal(sim.task.id, 't-read');
  assert.equal(findSimilarExistingTask('Tomar vitamina D', existing), null);
});
