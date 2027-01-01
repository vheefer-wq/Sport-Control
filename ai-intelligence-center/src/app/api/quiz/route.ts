import { z } from 'zod'
import { getAi } from '@/server/ai'
import { route } from '@/server/api'
import { answerQuestion } from '@/server/learning'

export const maxDuration = 90
export const POST = route(z.object({ id: z.string(), answer: z.string().max(4000), self: z.number().min(0).max(1).nullable().default(null) }), ({ user, body }) => answerQuestion(user.id, body.id, body.answer, body.self, getAi()), ['quiz', 60, 600])
