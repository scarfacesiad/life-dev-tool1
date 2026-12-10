import { describe, expect, it } from 'vitest'
import {
  bmrMifflin,
  computePlan,
  kcalMessage,
  kcalTone,
  maxDeficitFor,
  type NutritionProfile,
} from './calc'

const TODAY = '2026-12-10'

const base: NutritionProfile = {
  age: 30,
  sex: 'm',
  heightCm: 180,
  weightKg: 85,
  activityFactor: 1.55,
  goalWeightKg: null,
  goalDate: null,
  deficitKcal: 450,
  manualTargetKcal: null,
}

describe('metabolismo basale e fabbisogno', () => {
  it('Mifflin-St Jeor uomo: 10·85 + 6,25·180 − 5·30 + 5 = 1830', () => {
    expect(bmrMifflin('m', 85, 180, 30)).toBe(1830)
  })

  it('Mifflin-St Jeor donna: 10·70 + 6,25·165 − 5·40 − 161 = 1370,25', () => {
    expect(bmrMifflin('f', 70, 165, 40)).toBeCloseTo(1370.25)
  })

  it('TDEE = BMR × attività, target = TDEE − deficit', () => {
    const p = computePlan(base, TODAY)!
    expect(p.bmr).toBe(1830)
    expect(p.tdee).toBe(2837) // 1830 × 1,55 = 2836,5
    expect(p.deficit).toBe(450)
    expect(p.target).toBe(2387)
    expect(p.weeklyKg).toBeCloseTo(0.409, 3) // 450 × 7 / 7700
    expect(p.warnings).toEqual([])
  })

  it('proteine 1,8 g/kg; grassi 27% delle kcal; il resto carboidrati', () => {
    const p = computePlan(base, TODAY)!
    expect(p.protein).toBe(153) // 1,8 × 85
    expect(p.fat).toBe(72) // 2387 × 0,27 / 9 = 71,6
    expect(p.carbs).toBe(282) // (2387 − 153·4 − 72·9) / 4 = 281,75
  })

  it('le proteine usano il peso obiettivo se più basso', () => {
    const p = computePlan({ ...base, goalWeightKg: 80 }, TODAY)!
    expect(p.proteinRefKg).toBe(80)
    expect(p.protein).toBe(144)
  })

  it('profilo incompleto → null', () => {
    expect(computePlan({ ...base, age: null }, TODAY)).toBeNull()
    expect(computePlan({ ...base, weightKg: null }, TODAY)).toBeNull()
  })
})

describe('limiti di sicurezza', () => {
  it('1% del peso a settimana = 11 kcal/giorno per kg', () => {
    expect(maxDeficitFor(85)).toBe(935)
    expect(maxDeficitFor(60)).toBe(660)
  })

  it('mai sotto il metabolismo basale', () => {
    const p = computePlan(
      { ...base, sex: 'f', age: 40, heightCm: 165, weightKg: 70, activityFactor: 1.2 },
      TODAY,
    )!
    expect(p.bmr).toBe(1370)
    expect(p.tdee).toBe(1644) // 1370,25 × 1,2 = 1644,3
    expect(p.deficit).toBe(274)
    expect(p.target).toBe(1370)
    expect(p.warnings.map((w) => w.kind)).toEqual(['clampedBmr'])
  })

  it("mai oltre l'1% del peso a settimana", () => {
    const p = computePlan(
      { ...base, age: 25, heightCm: 190, weightKg: 60, activityFactor: 1.9, deficitKcal: 800 },
      TODAY,
    )!
    expect(p.tdee).toBe(3168) // 1667,5 × 1,9 = 3168,25
    expect(p.deficit).toBe(660)
    expect(p.target).toBe(2508)
    expect(p.warnings.map((w) => w.kind)).toEqual(['clampedRate'])
  })

  it('target manuale: vince, ma avvisa se sotto il BMR', () => {
    const p = computePlan(
      {
        ...base,
        sex: 'f',
        age: 40,
        heightCm: 165,
        weightKg: 70,
        activityFactor: 1.2,
        manualTargetKcal: 1200,
      },
      TODAY,
    )!
    expect(p.isManual).toBe(true)
    expect(p.target).toBe(1200)
    expect(p.proposedTarget).toBe(1370)
    expect(p.warnings.map((w) => w.kind)).toContain('manualBelowBmr')
    expect(p.warnings.map((w) => w.kind)).not.toContain('manualTooFast')
  })

  it('target manuale troppo basso per il ritmo', () => {
    const p = computePlan({ ...base, manualTargetKcal: 1850 }, TODAY)!
    // 2837 − 1850 = 987 > 935
    expect(p.warnings.map((w) => w.kind)).toEqual(['manualTooFast'])
  })

  it('deficit 0 = mantenimento', () => {
    const p = computePlan({ ...base, deficitKcal: 0 }, TODAY)!
    expect(p.target).toBe(p.tdee)
    expect(p.weeklyKg).toBe(0)
  })
})

describe('peso obiettivo e data', () => {
  it('obiettivo raggiunto → mantenimento', () => {
    const p = computePlan({ ...base, goalWeightKg: 85 }, TODAY)!
    expect(p.mode).toBe('maintain')
    expect(p.target).toBe(p.tdee)
    expect(p.goal).toBeNull()
  })

  it('data stimata di arrivo con il deficit in uso', () => {
    const p = computePlan({ ...base, goalWeightKg: 80 }, TODAY)!
    // 5 kg × 7700 / 450 = 85,6 → 86 giorni
    expect(p.goal!.kgToGo).toBe(5)
    expect(p.goal!.estimatedDate).toBe('2027-03-06')
    expect(p.goal!.tooFast).toBe(false)
  })

  it('data obiettivo raggiungibile ma serve più deficit → "in ritardo"', () => {
    const p = computePlan({ ...base, goalWeightKg: 80, goalDate: '2027-02-04' }, TODAY)!
    // 56 giorni: 5 × 7700 / 56 = 687,5
    expect(p.goal!.requiredDeficit).toBe(688)
    expect(p.goal!.requiredWeeklyKg).toBeCloseTo(0.625)
    expect(p.goal!.tooFast).toBe(false)
    expect(p.goal!.late).toBe(true)
    expect(p.warnings).toEqual([])
  })

  it('data obiettivo troppo vicina → avviso e data realistica', () => {
    const p = computePlan({ ...base, goalWeightKg: 70, goalDate: '2027-02-04' }, TODAY)!
    // 15 kg in 56 giorni = 2062 kcal/giorno > 935
    expect(p.goal!.tooFast).toBe(true)
    // con il deficit moderato: 15 × 7700 / 450 = 256,7 → 257 giorni
    expect(p.goal!.suggestedDate).toBe('2027-08-24')
    expect(p.warnings.map((w) => w.kind)).toEqual(['goalTooFast'])
  })

  it('data obiettivo passata', () => {
    const p = computePlan({ ...base, goalWeightKg: 80, goalDate: '2026-12-01' }, TODAY)!
    expect(p.warnings.map((w) => w.kind)).toEqual(['goalPast'])
    expect(p.goal!.suggestedDate).toBe('2027-03-06')
  })
})

describe('stato del giorno', () => {
  it('verde sotto il 90%, giallo dal 90%, rosso oltre il target', () => {
    expect(kcalTone(1500, 2000)).toBe('ok')
    expect(kcalTone(1800, 2000)).toBe('warn')
    expect(kcalTone(2000, 2000)).toBe('warn')
    expect(kcalTone(2001, 2000)).toBe('over')
    expect(kcalTone(3000, null)).toBe('ok')
  })

  it('messaggi', () => {
    expect(kcalMessage(1680, 2000)).toBe('Sei entro il tuo obiettivo: -320 kcal')
    expect(kcalMessage(2180, 2000)).toBe('Hai superato il target di 180 kcal')
    expect(kcalMessage(1900, 2000)).toBe('Quasi al limite: ti restano 100 kcal')
    expect(kcalMessage(0, 2000)).toBe('Hai 2.000 kcal a disposizione')
  })
})
