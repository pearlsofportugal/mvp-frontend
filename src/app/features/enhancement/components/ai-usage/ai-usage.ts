import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { AiUsageSummary } from '../../../../core/api/model';

/** A partir desta fração do limite o medidor passa a aviso. */
const NEAR_LIMIT = 0.8;
const HISTORY_DAYS = 7;
const DAY_MS = 86_400_000;

const integer = new Intl.NumberFormat('pt-PT');
const euros = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' });
const weekday = new Intl.DateTimeFormat('pt-PT', {
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
  timeZone: 'UTC',
});
const clock = new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit' });

type MeterState = 'ok' | 'near' | 'reached';

interface UsageMeter {
  label: string;
  used: number;
  limit: number;
  usedText: string;
  limitText: string;
  percent: number;
  state: MeterState;
}

interface UsageDayRow {
  date: string;
  label: string;
  calls: number;
  tokens: number;
  thinking: number;
  errors: number;
  cost: number | null;
}

@Component({
  selector: 'app-ai-usage',
  templateUrl: './ai-usage.html',
  styleUrl: './ai-usage.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AiUsageComponent {
  readonly usage = input.required<AiUsageSummary>();

  /** Só há medidor para os limites que estão ativos no backend. */
  protected readonly meters = computed<UsageMeter[]>(() => {
    const u = this.usage();
    const meters: UsageMeter[] = [];
    const add = (
      label: string,
      used: number,
      limit: number | null | undefined,
      format: (n: number) => string,
    ) => {
      if (!limit) return;
      const ratio = used / limit;
      meters.push({
        label,
        used,
        limit,
        usedText: format(used),
        limitText: format(limit),
        percent: Math.min(100, ratio * 100),
        state: ratio >= 1 ? 'reached' : ratio >= NEAR_LIMIT ? 'near' : 'ok',
      });
    };
    add('Chamadas hoje', u.calls, u.limits.calls, (n) => this.number(n));
    add('Tokens hoje', u.tokens, u.limits.tokens, (n) => this.number(n));
    if (u.prices_configured) {
      add('Custo hoje', u.cost_eur ?? 0, u.limits.cost_eur, (n) => this.money(n));
    }
    return meters;
  });

  /** Os tokens de saída incluem o raciocínio; aqui aparecem separados. */
  protected readonly tokenSplit = computed(() => {
    const u = this.usage();
    const prompt = u.prompt_tokens ?? 0;
    const thinking = u.thinking_tokens ?? 0;
    return { prompt, thinking, answer: Math.max(0, u.tokens - prompt - thinking) };
  });

  /** O backend só devolve dias com chamadas; os restantes aparecem a zero. */
  protected readonly days = computed<UsageDayRow[]>(() => {
    const u = this.usage();
    const byDate = new Map((u.history ?? []).map((d) => [d.date, d]));
    const today = Date.parse(`${u.date}T00:00:00Z`);
    return Array.from({ length: HISTORY_DAYS }, (_, i) => {
      const day = new Date(today - i * DAY_MS);
      const date = day.toISOString().slice(0, 10);
      const entry = byDate.get(date);
      return {
        date,
        label: i === 0 ? 'Hoje' : weekday.format(day),
        calls: entry?.calls ?? 0,
        tokens: entry?.tokens ?? 0,
        thinking: entry?.thinking_tokens ?? 0,
        errors: entry?.errors ?? 0,
        cost: entry?.cost_eur ?? null,
      };
    });
  });

  protected readonly errorsToday = computed(() => this.days()[0].errors);

  protected readonly resetTime = computed(() => clock.format(new Date(this.usage().resets_at)));

  protected number(value: number): string {
    return integer.format(value);
  }

  protected money(value: number): string {
    // um valor pequeno mas não nulo não pode aparecer como "0,00 €"
    return value > 0 && value < 0.01 ? `< ${euros.format(0.01)}` : euros.format(value);
  }
}
