import { env } from 'cloudflare:workers'
import { handle } from '../../../lib/server'

export async function POST(request: Request){
  return handle(request,env.DB)
}
