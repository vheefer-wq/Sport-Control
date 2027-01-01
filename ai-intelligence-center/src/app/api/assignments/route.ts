import { z } from 'zod'
import { getAi } from '@/server/ai'
import { route } from '@/server/api'
import { submitAssignment } from '@/server/learning'

export const maxDuration = 120
export const POST = route(z.object({ id: z.string(), answer: z.string().trim().min(80, 'Werk je aanpak eerst uit').max(12_000), checks: z.array(z.int()).nullable().default(null) }), ({ user, body }) => submitAssignment(user.id, body.id, body.answer, body.checks, getAi()), ['opdracht', 15, 3600])
