import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSmartBulkText } from './bulkTaskParser';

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
