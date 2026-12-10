import { db } from '@/db/db'
import { useLive } from '@/db/hooks'
import { repos } from '@/db/repo'
import { defaultCheckinQuestions } from '@/db/seed'
import type { CheckinAnswerType, CheckinQuestion, ID } from '@/db/types'

/** Tutte le domande (anche quelle disattivate), in ordine. */
export function useAllCheckinQuestions() {
  return useLive(() => db.checkinQuestions.orderBy('order').toArray(), [], [] as CheckinQuestion[])
}

/** Quante risposte ha ogni domanda (il tipo si può cambiare solo se non ne ha). */
export function useAnswerCounts() {
  return useLive(
    async () => {
      const counts: Record<ID, number> = {}
      await db.checkins.each((c) => {
        for (const id of Object.keys(c.answers)) counts[id] = (counts[id] ?? 0) + 1
      })
      return counts
    },
    [],
    {} as Record<ID, number>,
  )
}

export const isNumericType = (t: CheckinAnswerType) => t !== 'text'

/**
 * Serve almeno una domanda attiva obbligatoria: senza, il check-in risulterebbe
 * "fatto" appena aperto. Restituisce true se la modifica lascia la lista valida.
 */
export function keepsOneRequired(
  all: Pick<CheckinQuestion, 'id' | 'active' | 'required'>[],
  id: ID | null,
  patch: { active?: boolean; required?: boolean } | 'delete',
) {
  return all.some((q) => {
    if (q.id === id) {
      if (patch === 'delete') return false
      return (patch.active ?? q.active) && (patch.required ?? q.required)
    }
    return q.active && q.required
  })
}

export interface QuestionInput {
  text: string
  type: CheckinAnswerType
  required: boolean
  extraTextLabel: string | null
  showAddictionSummary: boolean
  inChart: boolean
}

export async function saveQuestion(input: QuestionInput, existing?: CheckinQuestion) {
  const data: QuestionInput = {
    ...input,
    text: input.text.trim(),
    extraTextLabel: input.type === 'text' ? null : input.extraTextLabel?.trim() || null,
    // il grafico mostra solo domande numeriche
    inChart: isNumericType(input.type) && input.inChart,
  }
  if (existing) return repos.checkinQuestions.update(existing.id, data)
  const last = await db.checkinQuestions.orderBy('order').last()
  await repos.checkinQuestions.add({
    ...data,
    order: (last?.order ?? -1) + 1,
    active: true,
    builtinKey: null,
  })
}

export const setQuestionActive = (q: CheckinQuestion, active: boolean) =>
  repos.checkinQuestions.update(q.id, { active })

export async function reorderQuestions(ids: ID[]) {
  await db.transaction('rw', db.checkinQuestions, async () => {
    for (const [order, id] of ids.entries()) await repos.checkinQuestions.update(id, { order })
  })
}

/** Elimina una domanda; le risposte già date restano nei check-in passati ma non si vedono più. */
export async function deleteQuestion(q: CheckinQuestion) {
  await repos.checkinQuestions.remove(q.id)
  return async () => {
    await db.transaction('rw', db.checkinQuestions, db.tombstones, async () => {
      await db.checkinQuestions.put(q)
      await db.tombstones.delete(q.id)
    })
  }
}

/** Rimette le 5 domande di default: riattiva quelle presenti e ricrea quelle eliminate. */
export async function restoreDefaultQuestions() {
  const all = await db.checkinQuestions.toArray()
  const defaults = defaultCheckinQuestions()
  let order = Math.max(-1, ...all.map((q) => q.order)) + 1
  let added = 0
  await db.transaction('rw', db.checkinQuestions, db.tombstones, async () => {
    for (const d of defaults) {
      const found = all.find((q) => q.builtinKey === d.builtinKey)
      if (found) {
        if (!found.active) await repos.checkinQuestions.update(found.id, { active: true })
      } else {
        // stesso id fisso della domanda eliminata: va tolto anche il suo tombstone
        await db.checkinQuestions.put({ ...d, order: order++ })
        await db.tombstones.delete(d.id)
        added++
      }
    }
  })
  return added
}
