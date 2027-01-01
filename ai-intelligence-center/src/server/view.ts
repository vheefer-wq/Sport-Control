import 'server-only'
import type { AdviceModel } from '@/core/advice'
import { bench, type ModelRow } from './queries'

export const toAdvice = (m: ModelRow): AdviceModel => ({
  id: m.id, name: m.name, provider: m.provider_name, status: m.status, openness: m.openness, context: m.context_window, priceIn: m.input_usd, priceOut: m.output_usd, releaseDate: m.release_date, categories: m.categories, capabilities: m.capabilities,
  speed: bench(m, 'snelheid')?.score ?? null, intelligence: bench(m, 'intelligentie')?.score ?? null, coding: bench(m, 'coding')?.score ?? null, reasoning: bench(m, 'reasoning')?.score ?? null,
})
