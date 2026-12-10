import { TestBed } from '@angular/core/testing';

import type { JobProgress } from '../../../../core/api/model';
import { RunChangesComponent } from './run-changes';

const PROGRESS: JobProgress = {
  new_listings: 12,
  changed_listings: 1,
  unchanged_listings: 140,
  reactivated_listings: 0,
  removed_listings: 3,
  skipped_sold: 0,
  removal_blocked: false,
};

describe('RunChangesComponent', () => {
  async function render(progress: JobProgress | null, compact = false): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(RunChangesComponent);
    fixture.componentRef.setInput('progress', progress);
    fixture.componentRef.setInput('compact', compact);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

  const tile = (el: HTMLElement, name: string) => [
    text(el.querySelector(`[data-test="${name}"] dt`)),
    text(el.querySelector(`[data-test="${name}"] dd`)),
  ];

  it('shows what came in, changed and left', async () => {
    const el = await render(PROGRESS);
    expect(tile(el, 'added')).toEqual(['Novos', '12']);
    expect(tile(el, 'changed')).toEqual(['Alterados', '1']);
    expect(tile(el, 'removed')).toEqual(['Removidos', '3']);
    expect(tile(el, 'unchanged')).toEqual(['Sem alterações', '140']);
    expect(el.querySelector('[data-test="back"], [data-test="sold"], [role="status"]')).toBeNull();
  });

  it('adds the rarer figures only when there is something to say', async () => {
    const el = await render({ ...PROGRESS, reactivated_listings: 2, skipped_sold: 5 });
    expect(tile(el, 'back')).toEqual(['Voltaram', '2']);
    expect(tile(el, 'sold')).toEqual(['Vendidos ignorados', '5']);
  });

  it('is a single line in the list, with singular and plural', async () => {
    const el = await render(PROGRESS, true);
    expect(text(el)).toContain('+12 novos');
    expect(text(el)).toContain('1 alterado');
    expect(text(el)).not.toContain('1 alterados');
    expect(text(el)).toContain('−3 removidos');
  });

  it('warns when removal was held back by a safety limit', async () => {
    const blocked = { ...PROGRESS, removal_blocked: true };
    expect((await render(blocked)).querySelector('[role="status"]')).not.toBeNull();
    expect(text(await render(blocked, true))).toContain('remoção retida');
  });

  it('does not pass off an old run, with no breakdown, as zero changes', async () => {
    const old: JobProgress = { new_listings: 5, changed_listings: null };
    expect(text(await render(old))).toBe('');
    expect(text(await render(old, true))).toBe('');
  });
});
