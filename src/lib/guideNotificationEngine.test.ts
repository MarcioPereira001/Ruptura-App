import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldPlayGuideCountdownCue } from './guideNotificationEngine';

test('shouldPlayGuideCountdownCue fires ONLY at 5m..1m (every minute) and 30s/20s/10s without looping', () => {
  const total = 600; // 10 min

  // Deve tocar nos marcos exatos: 300, 240, 180, 120, 60, 30, 20, 10
  for (const sec of [300, 240, 180, 120, 60, 30, 20, 10]) {
    assert.equal(shouldPlayGuideCountdownCue(sec, total), true, `Expected cue at ${sec}s`);
  }

  // NÃO deve tocar em nenhum outro segundo (evita loop sonoro sobrepondo YouTube)
  for (const sec of [600, 540, 420, 360, 301, 299, 250, 181, 61, 50, 45, 40, 31, 29, 25, 15, 5, 1, 0]) {
    assert.equal(shouldPlayGuideCountdownCue(sec, total), false, `Did NOT expect cue at ${sec}s`);
  }

  // Não toca no instante inicial exato se a tarefa tiver exatamente 5 min (300s)
  assert.equal(shouldPlayGuideCountdownCue(300, 300), false);
  assert.equal(shouldPlayGuideCountdownCue(240, 300), true);
});
