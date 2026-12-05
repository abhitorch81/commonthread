import { requestExpandedMode } from '@devvit/web/client';
import { api } from './api.js';

const playButton = document.getElementById('play');
const statsLine = document.getElementById('stats');

playButton?.addEventListener('click', (event) => {
  requestExpandedMode(event, 'game');
});

const loadStats = async (): Promise<void> => {
  try {
    const peek = await api.peek();
    const bits: string[] = [];
    if (peek.streak > 0) bits.push(`🔥 ${peek.streak}-day streak`);
    if (peek.stats.plays > 0) {
      bits.push(`${Math.round((peek.stats.solved / peek.stats.plays) * 100)}% solved today`);
    }
    if (peek.author) bits.push(`woven by u/${peek.author}`);
    if (statsLine) statsLine.textContent = bits.join(' · ');
    if (playButton) {
      if (peek.status === 'won') playButton.textContent = 'See today’s result';
      else if (peek.status === 'lost') playButton.textContent = 'See today’s answers';
      else if (peek.status === 'playing') playButton.textContent = 'Continue today’s puzzle';
    }
  } catch {
    // The splash still works without stats.
  }
};

void loadStats();
