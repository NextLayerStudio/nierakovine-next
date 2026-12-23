import { davka } from '@/lib/poradna'

export const GET = (req: Request) => Response.json(davka(Object.fromEntries(new URL(req.url).searchParams)))
