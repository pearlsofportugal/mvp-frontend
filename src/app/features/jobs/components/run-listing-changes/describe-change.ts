import type { ListingChangeRead } from '../../../../core/api/model';

const TYPE_LABELS: Record<ListingChangeRead['change_type'], string> = {
  new: 'Novo',
  changed: 'Alterado',
  reactivated: 'Voltou',
  removed: 'Removido',
};

const REMOVAL_REASONS: Record<string, string> = {
  missing: 'Já não está no site',
  gone: 'A página deixou de existir',
  sold: 'Marcado como vendido ou arrendado',
  url_changed: 'Mudou de endereço (continua noutro anúncio)',
};

/** Vários campos do backend podem partilhar o mesmo nome no ecrã. */
const FIELD_LABELS: Record<string, string> = {
  title: 'Título',
  price_amount: 'Preço',
  price_currency: 'Moeda',
  price_per_m2: 'Preço por m²',
  price_on_request: 'Preço sob consulta',
  business_type: 'Negócio',
  property_type: 'Tipo',
  condition: 'Estado',
  typology: 'Tipologia',
  typology_extra: 'Tipologia',
  bedrooms: 'Quartos',
  bathrooms: 'Casas de banho',
  floor: 'Piso',
  area_useful_m2: 'Área útil',
  area_gross_m2: 'Área bruta',
  area_land_m2: 'Área do terreno',
  district: 'Localização',
  county: 'Localização',
  parish: 'Localização',
  full_address: 'Localização',
  district_code: 'Localização',
  county_code: 'Localização',
  parish_code: 'Localização',
  latitude: 'Localização',
  longitude: 'Localização',
  has_garage: 'Características',
  has_elevator: 'Características',
  has_balcony: 'Características',
  has_air_conditioning: 'Características',
  has_pool: 'Características',
  has_garden: 'Características',
  energy_certificate: 'Certificado energético',
  construction_year: 'Ano de construção',
  advertiser: 'Contactos',
  contacts: 'Contactos',
  raw_description: 'Descrição',
  description: 'Descrição',
  description_clean: 'Descrição',
  description_quality_score: 'Descrição',
  meta_description: 'Meta descrição',
};

/** Campos curtos em que vale a pena mostrar o antes e o depois. */
const SHOW_VALUES = new Set([
  'title',
  'price_amount',
  'typology',
  'property_type',
  'condition',
  'bedrooms',
  'bathrooms',
  'floor',
  'area_useful_m2',
  'area_gross_m2',
  'area_land_m2',
  'energy_certificate',
  'construction_year',
]);

const number = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 2 });

function value(field: string, raw: unknown, currency: string): string {
  if (raw === null || raw === undefined || raw === '') return '—';
  if (field === 'price_amount') {
    return new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(Number(raw));
  }
  if (field.startsWith('area_')) return `${number.format(Number(raw))} m²`;
  return String(raw);
}

function photos(change: { added?: number; removed?: number }): string {
  const parts = [];
  if (change.added) parts.push(`+${change.added}`);
  if (change.removed) parts.push(`−${change.removed}`);
  return parts.length ? `Fotos: ${parts.join(' ')}` : 'Fotos: nova ordem';
}

export function typeLabel(type: ListingChangeRead['change_type']): string {
  return TYPE_LABELS[type];
}

/** Frases curtas sobre o que aconteceu ao anúncio, com o preço em primeiro lugar. */
export function describeChange(item: ListingChangeRead): string[] {
  const changes = (item.changes ?? {}) as Record<string, any>;
  if (item.change_type === 'removed') {
    const reason = REMOVAL_REASONS[changes['reason']];
    return reason ? [reason] : [];
  }

  const currency = item.price_currency || 'EUR';
  const withValues: string[] = [];
  const namesOnly = new Set<string>();
  const fields = Object.keys(changes).sort(
    (a, b) => Number(b === 'price_amount') - Number(a === 'price_amount'),
  );
  for (const field of fields) {
    if (field === 'media') continue;
    const label = FIELD_LABELS[field] ?? field;
    if (SHOW_VALUES.has(field)) {
      const { old, new: next } = changes[field];
      withValues.push(`${label}: ${value(field, old, currency)} → ${value(field, next, currency)}`);
    } else {
      namesOnly.add(label);
    }
  }

  const lines = [...withValues];
  if (changes['media']) lines.push(photos(changes['media']));
  if (namesOnly.size) lines.push(`Também mudou: ${[...namesOnly].join(', ').toLowerCase()}`);
  return lines;
}
