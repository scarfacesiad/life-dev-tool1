import type { DayKey } from '@/db/types'
import { addDaysKey, diffDays } from '@/lib/dates'

/** Energia di 1 kg di grasso corporeo (stima standard). */
export const KCAL_PER_KG = 7700
/** Ritmo massimo di perdita consigliato: 1% del peso a settimana. */
export const MAX_WEEKLY_LOSS_RATIO = 0.01
/** Proteine consigliate in deficit per mantenere la massa muscolare (g per kg). */
export const PROTEIN_G_PER_KG = 1.8
/** Quota di calorie dai grassi nella ripartizione suggerita. */
export const FAT_SHARE = 0.27

export type Sex = 'm' | 'f'

export const ACTIVITY_LEVELS = [
  { factor: 1.2, label: 'Sedentario', hint: 'Lavoro da seduto, quasi niente sport' },
  { factor: 1.375, label: 'Leggero', hint: 'Allenamento 1–3 volte a settimana' },
  { factor: 1.55, label: 'Moderato', hint: 'Allenamento 3–5 volte a settimana' },
  { factor: 1.725, label: 'Alto', hint: 'Allenamento 6–7 volte a settimana' },
  { factor: 1.9, label: 'Molto alto', hint: 'Lavoro fisico + allenamento ogni giorno' },
] as const

export const activityLabel = (factor: number) =>
  ACTIVITY_LEVELS.find((a) => a.factor === factor)?.label ?? `×${factor}`

export interface NutritionProfile {
  age: number | null
  sex: Sex | null
  heightCm: number | null
  weightKg: number | null
  activityFactor: number
  goalWeightKg: number | null
  goalDate: DayKey | null
  deficitKcal: number
  manualTargetKcal: number | null
}

export type CompleteProfile = NutritionProfile & {
  age: number
  sex: Sex
  heightCm: number
  weightKg: number
}

export const isComplete = (p: NutritionProfile): p is CompleteProfile =>
  p.age != null && p.sex != null && p.heightCm != null && p.weightKg != null

/** Metabolismo basale, formula Mifflin-St Jeor (kcal/giorno, non arrotondato). */
export function bmrMifflin(sex: Sex, weightKg: number, heightCm: number, age: number) {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'm' ? 5 : -161)
}

/** Deficit giornaliero che corrisponde all'1% del peso a settimana (= 11 kcal per kg). */
export const maxDeficitFor = (weightKg: number) =>
  Math.round((weightKg * MAX_WEEKLY_LOSS_RATIO * KCAL_PER_KG) / 7)

/** kg a settimana che corrispondono a un deficit giornaliero (negativo = aumento). */
export const weeklyKgFromDeficit = (deficitKcal: number) => (deficitKcal * 7) / KCAL_PER_KG

export type WarningKind =
  'clampedBmr' | 'clampedRate' | 'manualBelowBmr' | 'manualTooFast' | 'goalTooFast' | 'goalPast'

export interface PlanWarning {
  kind: WarningKind
  text: string
}

export interface GoalOutlook {
  kgToGo: number
  /** Data stimata di arrivo con il target in uso (null se non c'è deficit). */
  estimatedDate: DayKey | null
  /** Solo con una data obiettivo futura. */
  requiredDeficit: number | null
  requiredWeeklyKg: number | null
  /** La data obiettivo richiede più dell'1%/settimana o di scendere sotto il BMR. */
  tooFast: boolean
  /** Con il target in uso si arriva dopo la data obiettivo (ma sarebbe possibile in tempo). */
  late: boolean
  /** Data più realistica proposta quando `tooFast` o la data è passata. */
  suggestedDate: DayKey | null
}

export interface NutritionPlan {
  bmr: number
  tdee: number
  /** 'maintain' quando il peso obiettivo è già raggiunto. */
  mode: 'loss' | 'maintain'
  requestedDeficit: number
  /** Deficit massimo consigliato (min tra 1%/settimana e TDEE − BMR). */
  safeMaxDeficit: number
  /** Deficit proposto dall'app, dopo i limiti di sicurezza. */
  deficit: number
  proposedTarget: number
  target: number
  isManual: boolean
  /** Perdita settimanale attesa con il target in uso (kg, negativo = aumento). */
  weeklyKg: number
  protein: number
  /** Peso di riferimento delle proteine (obiettivo se più basso dell'attuale). */
  proteinRefKg: number
  carbs: number
  fat: number
  goal: GoalOutlook | null
  warnings: PlanWarning[]
}

const fmt = (n: number, d = 0) =>
  new Intl.NumberFormat('it-IT', { maximumFractionDigits: d, useGrouping: 'always' }).format(n)

const fmtDay = (d: DayKey) => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`

const dateAfter = (today: DayKey, kg: number, deficit: number) =>
  addDaysKey(today, Math.ceil((kg * KCAL_PER_KG) / deficit))

/**
 * Fabbisogno e target del giorno. Restituisce null se mancano età, sesso, altezza o peso.
 * Il target proposto = TDEE − deficit, con due limiti: mai sotto il BMR e mai oltre l'1% del
 * peso a settimana. Il target manuale vince sempre, ma genera un avviso se fuori da quei limiti.
 */
export function computePlan(p: NutritionProfile, today: DayKey): NutritionPlan | null {
  if (!isComplete(p)) return null
  const bmrExact = bmrMifflin(p.sex, p.weightKg, p.heightCm, p.age)
  const bmr = Math.round(bmrExact)
  const tdee = Math.round(bmrExact * p.activityFactor)
  const warnings: PlanWarning[] = []

  const reached = p.goalWeightKg != null && p.weightKg <= p.goalWeightKg
  const mode = reached ? 'maintain' : 'loss'
  const requestedDeficit = Math.max(0, Math.round(p.deficitKcal))
  const rateMax = maxDeficitFor(p.weightKg)
  const bmrMax = Math.max(0, tdee - bmr)
  const safeMaxDeficit = Math.min(rateMax, bmrMax)

  let deficit = mode === 'maintain' ? 0 : requestedDeficit
  if (deficit > safeMaxDeficit) {
    deficit = safeMaxDeficit
    // un solo avviso: quello del limite più stretto
    warnings.push(
      bmrMax <= rateMax
        ? {
            kind: 'clampedBmr',
            text: `Un deficit di ${fmt(requestedDeficit)} kcal ti porterebbe sotto il metabolismo basale (${fmt(bmr)} kcal): lo limito a ${fmt(deficit)} kcal.`,
          }
        : {
            kind: 'clampedRate',
            text: `Un deficit di ${fmt(requestedDeficit)} kcal farebbe perdere più dell'1% del peso a settimana: lo limito a ${fmt(deficit)} kcal (circa ${fmt(weeklyKgFromDeficit(deficit), 1)} kg/settimana).`,
          },
    )
  }

  const proposedTarget = tdee - deficit
  const isManual = p.manualTargetKcal != null && p.manualTargetKcal > 0
  const target = isManual ? Math.round(p.manualTargetKcal!) : proposedTarget

  if (isManual) {
    if (target < bmr)
      warnings.push({
        kind: 'manualBelowBmr',
        text: `Il target manuale (${fmt(target)} kcal) è sotto il tuo metabolismo basale (${fmt(bmr)} kcal): è sconsigliato mangiare così poco.`,
      })
    if (tdee - target > rateMax)
      warnings.push({
        kind: 'manualTooFast',
        text: `Con ${fmt(target)} kcal perderesti circa ${fmt(weeklyKgFromDeficit(tdee - target), 1)} kg a settimana, più dell'1% del peso (${fmt(p.weightKg * MAX_WEEKLY_LOSS_RATIO, 1)} kg).`,
      })
  }

  const weeklyKg = weeklyKgFromDeficit(tdee - target)

  // Macro: proteine sul peso di riferimento, grassi al 27% delle kcal, il resto carboidrati.
  const proteinRefKg =
    p.goalWeightKg != null && p.goalWeightKg < p.weightKg ? p.goalWeightKg : p.weightKg
  const protein = Math.round(PROTEIN_G_PER_KG * proteinRefKg)
  const fat = Math.round((target * FAT_SHARE) / 9)
  const carbs = Math.max(0, Math.round((target - protein * 4 - fat * 9) / 4))

  let goal: GoalOutlook | null = null
  if (p.goalWeightKg != null && !reached) {
    const kgToGo = Math.round((p.weightKg - p.goalWeightKg) * 10) / 10
    const dailyDeficit = tdee - target
    const estimatedDate = dailyDeficit > 0 ? dateAfter(today, kgToGo, dailyDeficit) : null
    // Data realistica: con il deficit moderato proposto (o col massimo sicuro se è 0).
    const realisticDeficit = deficit > 0 ? deficit : safeMaxDeficit
    const realistic = realisticDeficit > 0 ? dateAfter(today, kgToGo, realisticDeficit) : null
    goal = {
      kgToGo,
      estimatedDate,
      requiredDeficit: null,
      requiredWeeklyKg: null,
      tooFast: false,
      late: false,
      suggestedDate: null,
    }
    if (p.goalDate) {
      const days = diffDays(p.goalDate, today)
      if (days <= 0) {
        goal.suggestedDate = realistic
        warnings.push({
          kind: 'goalPast',
          text: `La data obiettivo (${fmtDay(p.goalDate)}) è già passata${realistic ? `: una data realistica è il ${fmtDay(realistic)}` : ''}.`,
        })
      } else {
        const required = Math.round((kgToGo * KCAL_PER_KG) / days)
        goal.requiredDeficit = required
        goal.requiredWeeklyKg = (kgToGo * 7) / days
        goal.tooFast = required > safeMaxDeficit
        goal.late = !goal.tooFast && (estimatedDate == null || estimatedDate > p.goalDate)
        if (goal.tooFast) {
          goal.suggestedDate = realistic
          warnings.push({
            kind: 'goalTooFast',
            text: `Per arrivare a ${fmt(p.goalWeightKg, 1)} kg entro il ${fmtDay(p.goalDate)} dovresti perdere ${fmt(goal.requiredWeeklyKg, 1)} kg a settimana (deficit di ${fmt(required)} kcal): è troppo veloce${realistic ? `. Una data più realistica è il ${fmtDay(realistic)}` : ''}.`,
          })
        }
      }
    }
  }

  return {
    bmr,
    tdee,
    mode,
    requestedDeficit,
    safeMaxDeficit,
    deficit,
    proposedTarget,
    target,
    isManual,
    weeklyKg,
    protein,
    proteinRefKg,
    carbs,
    fat,
    goal,
    warnings,
  }
}

// ---------- Stato del giorno ----------

export type KcalTone = 'ok' | 'warn' | 'over'

/** Vicino al limite dal 90% del target (per le calorie l'80% arriva troppo presto: è a cena). */
export const KCAL_WARN_RATIO = 0.9

export function kcalTone(eaten: number, target: number | null): KcalTone {
  if (!target || target <= 0) return 'ok'
  if (eaten > target) return 'over'
  if (eaten >= target * KCAL_WARN_RATIO) return 'warn'
  return 'ok'
}

/** Messaggio dell'anello: "Sei entro il tuo obiettivo: -320 kcal" / "Hai superato il target di 180 kcal". */
export function kcalMessage(eaten: number, target: number | null): string {
  if (!target) return eaten ? `${fmt(eaten)} kcal mangiate` : 'Ancora niente registrato'
  const diff = Math.round(target - eaten)
  if (eaten === 0) return `Hai ${fmt(target)} kcal a disposizione`
  if (diff < 0) return `Hai superato il target di ${fmt(-diff)} kcal`
  if (diff === 0) return 'Hai raggiunto esattamente il target'
  if (eaten >= target * KCAL_WARN_RATIO) return `Quasi al limite: ti restano ${fmt(diff)} kcal`
  return `Sei entro il tuo obiettivo: -${fmt(diff)} kcal`
}
