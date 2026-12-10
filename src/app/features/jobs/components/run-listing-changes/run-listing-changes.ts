import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { RealEstateService } from '../../../../core/services/listings.service';
import { safeValue } from '../../../../core/utils/resource.util';
import { describeChange, typeLabel } from './describe-change';

const PAGE_SIZE = 100;

/** Os anúncios que uma recolha acrescentou, alterou ou retirou, um a um. */
@Component({
  selector: 'app-run-listing-changes',
  templateUrl: './run-listing-changes.html',
  styleUrl: './run-listing-changes.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RunListingChangesComponent {
  private readonly listings = inject(RealEstateService);

  readonly jobId = input.required<string>();
  /** Só serve para voltar a pedir a lista quando a recolha termina. */
  readonly status = input<string>();

  private readonly resource = rxResource({
    params: () => ({ jobId: this.jobId(), status: this.status() }),
    stream: ({ params }) =>
      this.listings.getChanges({ scrape_job_id: params.jobId, page_size: PAGE_SIZE }),
  });

  protected readonly failed = computed(() => !!this.resource.error());

  protected readonly items = computed(() =>
    (safeValue(this.resource)?.items ?? []).map((change) => ({
      id: change.id,
      type: change.change_type,
      label: typeLabel(change.change_type),
      title: change.title || change.source_url || 'Anúncio sem título',
      url: change.source_url,
      details: describeChange(change),
    })),
  );

  protected readonly total = computed(() => safeValue(this.resource)?.total ?? 0);
}
