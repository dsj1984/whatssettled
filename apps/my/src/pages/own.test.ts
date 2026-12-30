import { describe, expect, it } from 'vitest';
import type { Agent } from '../desk/desk.ts';
import { status } from './own.ts';

const NOW = Date.parse('2026-12-30T15:54:00Z');
const MINUTE = 60_000;
const agent = (name: string, minutes: number | null): Agent => ({
  id: `${name}-${minutes}`,
  name,
  company: 'openai',
  created_at: 0,
  last_used: minutes === null ? null : NOW - minutes * MINUTE,
});
const shown = (agents: Agent[], paused = false) => String(status({ paused }, agents, NOW));

describe('who is at work', () => {
  it('tells those at work from those that have stopped', () => {
    const text = shown([agent('Google', 27), agent('Claude', 11), agent('Codex', 1)]);
    expect(text).toContain('<b>Codex</b> is at work.');
    expect(text).toContain('<b>Claude</b> has stopped. It last worked 11 min ago.');
    expect(text).toContain('<b>Google</b> has stopped. It last worked 27 min ago.');
    expect(text).toContain('Stop all agents');
  });

  it('names an app once, by its latest use, and leaves out what was never used', () => {
    const text = shown([agent('Google', null), agent('Google', 50), agent('Google', 2)]);
    expect(text).toContain('<b>Google</b> is at work.');
    expect(text).not.toContain('has stopped');
  });

  it('has nothing to stop when all were silent for an hour, and forgets them after a day', () => {
    expect(shown([agent('Codex', 90)])).toContain('It last worked 2 h ago');
    expect(shown([agent('Codex', 90)])).not.toContain('Stop all agents');
    expect(shown([agent('Codex', 25 * 60)])).toBe('');
  });

  it('only offers to go on when everything is stopped', () => {
    const text = shown([agent('Codex', 1)], true);
    expect(text).toContain('Allow agents again');
    expect(text).not.toContain('at work');
  });
});
