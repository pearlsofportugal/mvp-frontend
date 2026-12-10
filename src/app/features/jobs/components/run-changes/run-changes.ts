import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { JobProgress } from '../../../../core/api/model';

/**
 * O que uma recolha trouxe, alterou e retirou.
 * `compact` é a versão de uma célula da lista; sem ela são os cartões do detalhe.
 */
@Component({
  selector: 'app-run-changes',
  templateUrl: './run-changes.html',
  styleUrl: './run-changes.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RunChangesComponent {
  readonly progress = input<JobProgress | null | undefined>();
  readonly compact = input(false);

  /** null nas recolhas anteriores a este registo, o que não é o mesmo que zero. */
  protected readonly changes = computed(() => {
    const p = this.progress();
    if (!p || p.changed_listings == null) return null;
    return {
      added: p.new_listings ?? 0,
      changed: p.changed_listings,
      removed: p.removed_listings ?? 0,
      unchanged: p.unchanged_listings ?? 0,
      back: p.reactivated_listings ?? 0,
      sold: p.skipped_sold ?? 0,
      blocked: p.removal_blocked ?? false,
    };
  });
}
