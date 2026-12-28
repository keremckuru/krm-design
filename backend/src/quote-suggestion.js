import {z} from 'zod';
import {clients,imageCounts,kitServices,visualService} from '../../frontend/lib/quote-brief.js';
import {inquiryBudgets} from '../../frontend/lib/studio-content.js';

export const briefSchema = z.object({
  client: z.enum(clients),
  timing: z.enum(['flexible','standard','priority']),
  count: z.number().int().min(1).max(100)
}).strict();

export function validBrief(data) {
  if (!data.brief) return true; // The original short form also accepts historical identifiers.
  if (!inquiryBudgets.includes(data.budget)) return false;
  if (data.deadline && !z.iso.date().safeParse(data.deadline).success) return false;
  if (data.service === visualService) return imageCounts.includes(data.brief.count);
  return kitServices.includes(data.service);
}

// Server-only configuration, in EUR cents. Missing configuration must never
// lose an inquiry or silently turn it into a zero-price quote.
export function suggestQuote(data, raw = process.env.KRM_QUOTE_RATES) {
  if (!raw || !data.brief || !validBrief(data)) return null;
  let rates;
  try { rates = JSON.parse(raw); } catch { return null; }
  const {count,timing} = data.brief;
  const visual = data.service === visualService;
  const quantity = visual ? 1 : count;
  const unit = visual ? rates?.images?.[count] : rates?.kits?.[data.service];
  const percent = timing === 'priority' ? rates?.priorityPercent : 0;
  if (!Number.isSafeInteger(unit) || unit < 1 || unit > 99999999 ||
      !Number.isInteger(percent) || percent < 0 || percent > 100) return null;
  const subtotal = quantity * unit;
  const extras = Math.round(subtotal * percent / 100);
  return {currency:'EUR',quantity,unit,extras,total:subtotal+extras};
}
