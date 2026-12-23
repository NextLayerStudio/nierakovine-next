import { navrhy } from '@/lib/hladanie'

export const GET = (req: Request) => navrhy(req, 'en')
