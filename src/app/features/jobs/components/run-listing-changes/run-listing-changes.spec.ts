import { TestBed } from '@angular/core/testing';
import { of, throwError, Observable } from 'rxjs';

import type { ListingChangeRead } from '../../../../core/api/model';
import { RealEstateService } from '../../../../core/services/listings.service';
import { describeChange } from './describe-change';
import { RunListingChangesComponent } from './run-listing-changes';

function change(overrides: Partial<ListingChangeRead>): ListingChangeRead {
  return {
    id: crypto.randomUUID(),
    listing_id: 'l1',
    change_type: 'changed',
    created_at: '2026-12-10T10:00:00Z',
    title: 'Apartamento T2',
    source_url: 'https://agency.pt/imovel/1',
    price_currency: 'EUR',
    ...overrides,
  };
}

/** `Intl` separa milhares e moeda com espaços não separáveis. */
const plain = (s: string) => s.replace(/\s+/g, ' ');

describe('describeChange', () => {
  it('puts the price first, with before and after', () => {
    const lines = describeChange(
      change({
        changes: {
          description: {},
          media: { added: 2, removed: 1 },
          price_amount: { old: '250000.00', new: '240000.00' },
        },
      }),
    ).map(plain);

    expect(lines).toEqual([
      'Preço: 250 000 € → 240 000 €',
      'Fotos: +2 −1',
      'Também mudou: descrição',
    ]);
  });

  it('names each kind of field once', () => {
    const changes = { district: {}, county: {}, parish: {}, has_pool: {} };
    expect(describeChange(change({ changes }))).toEqual([
      'Também mudou: localização, características',
    ]);
  });

  it('says photos were only reordered', () => {
    expect(describeChange(change({ changes: { media: { added: 0, removed: 0 } } }))).toEqual([
      'Fotos: nova ordem',
    ]);
  });

  it('explains why a listing was removed', () => {
    const removed = change({ change_type: 'removed', changes: { reason: 'sold' } });
    expect(describeChange(removed)).toEqual(['Marcado como vendido ou arrendado']);
  });

  it('has nothing to add for a new listing', () => {
    expect(describeChange(change({ change_type: 'new', changes: undefined }))).toEqual([]);
  });
});

describe('RunListingChangesComponent', () => {
  async function render(response: Observable<{ items: ListingChangeRead[]; total: number }>) {
    const getChanges = vi.fn(() => response);
    TestBed.configureTestingModule({
      providers: [{ provide: RealEstateService, useValue: { getChanges } }],
    });
    const fixture = TestBed.createComponent(RunListingChangesComponent);
    fixture.componentRef.setInput('jobId', 'job-1');
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, getChanges };
  }

  it('lists the listings of this run with a link to each ad', async () => {
    const { el, getChanges } = await render(
      of({ items: [change({}), change({ change_type: 'removed' })], total: 2 }),
    );

    expect(getChanges).toHaveBeenCalledWith({ scrape_job_id: 'job-1', page_size: 100 });
    expect(el.querySelectorAll('li').length).toBe(2);
    expect(el.querySelector('a')?.getAttribute('href')).toBe('https://agency.pt/imovel/1');
    expect(el.textContent).toContain('Removido');
    expect(el.textContent).not.toContain('mais recentes');
  });

  it('says when there are more than it shows', async () => {
    const { el } = await render(of({ items: [change({})], total: 340 }));
    expect(plain(el.textContent ?? '')).toContain('A mostrar os 1 mais recentes de 340.');
  });

  it('takes no room when the run changed nothing', async () => {
    const { el } = await render(of({ items: [], total: 0 }));
    expect(el.textContent?.trim()).toBe('');
  });

  it('says so when the list cannot be loaded', async () => {
    const { el } = await render(throwError(() => new Error('boom')));
    expect(el.textContent).toContain('Não foi possível carregar');
  });
});
