import { ComponentFixture, TestBed } from '@angular/core/testing';

import type { AiUsageSummary } from '../../../../core/api/model';
import { AiUsageComponent } from './ai-usage';

const USAGE: AiUsageSummary = {
  date: '2026-12-10',
  calls: 300,
  tokens: 1000,
  prompt_tokens: 600,
  thinking_tokens: 100,
  cost_eur: null,
  limits: { calls: 1500, tokens: null, cost_eur: null },
  budget_reached: false,
  resets_at: '2026-12-11T00:00:00+00:00',
  prices_configured: false,
  history: [
    { date: '2026-12-08', calls: 7, tokens: 50, errors: 2, cost_eur: null },
    { date: '2026-12-10', calls: 300, tokens: 1000, errors: 0, cost_eur: null },
  ],
};

describe('AiUsageComponent', () => {
  let fixture: ComponentFixture<AiUsageComponent>;

  async function render(overrides: Partial<AiUsageSummary> = {}): Promise<HTMLElement> {
    fixture = TestBed.createComponent(AiUsageComponent);
    fixture.componentRef.setInput('usage', { ...USAGE, ...overrides });
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const rows = (el: HTMLElement) => Array.from(el.querySelectorAll('tbody tr'));

  it('shows today’s calls against the daily limit', async () => {
    const el = await render();
    const meter = el.querySelector('[role="meter"]')!;
    expect(meter.getAttribute('aria-valuenow')).toBe('300');
    expect(meter.getAttribute('aria-valuemax')).toBe('1500');
    expect((meter.firstElementChild as HTMLElement).style.width).toBe('20%');
    expect(el.querySelector('.meter--near, .meter--reached, [role="alert"]')).toBeNull();
  });

  it('warns from 80% of a limit', async () => {
    const el = await render({ calls: 1200 });
    expect(el.querySelector('.meter--near')).not.toBeNull();
    expect(text(el)).toContain('Perto do limite');
  });

  it('says so when the budget is reached, without overflowing the bar', async () => {
    const el = await render({ calls: 1600, budget_reached: true });
    expect(el.querySelector('[role="alert"]')).not.toBeNull();
    expect(el.querySelector('.meter--reached')).not.toBeNull();
    expect((el.querySelector('.meter-fill') as HTMLElement).style.width).toBe('100%');
  });

  it('splits tokens into input, answer and thinking', async () => {
    const el = await render();
    expect(text(el.querySelector('[data-test="tokens"]'))).toContain(
      'Entrada 600 · Resposta 300 · Raciocínio 100',
    );
  });

  it('does not show a cost while model prices are not configured', async () => {
    const el = await render();
    expect(text(el.querySelector('[data-test="cost"]'))).toContain('Preços do modelo por definir');
    expect(text(el.querySelector('thead'))).not.toContain('Custo');
  });

  it('shows cost and its limit once prices are configured', async () => {
    const el = await render({
      prices_configured: true,
      cost_eur: 1.5,
      limits: { calls: 1500, cost_eur: 5 },
    });
    expect(text(el.querySelector('[data-test="cost"]'))).toContain('1,50');
    expect(el.querySelectorAll('[role="meter"]').length).toBe(2);
    expect(text(el.querySelector('thead'))).toContain('Custo');
  });

  it('lists seven days, newest first, with zeros for the days without calls', async () => {
    const el = await render();
    const list = rows(el);
    expect(list.length).toBe(7);
    expect(text(list[0])).toContain('Hoje');
    expect(list[1].classList).toContain('history-row--idle');
    expect(Array.from(list[2].querySelectorAll('td')).map((td) => text(td))).toEqual([
      '7',
      '50',
      '0',
      '2',
    ]);
  });

  it('shows calls as a plain figure when there is no call limit', async () => {
    const el = await render({ limits: {} });
    expect(el.querySelector('[role="meter"]')).toBeNull();
    expect(text(el)).toContain('Sem limite diário');
  });
});
