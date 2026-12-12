import { verify } from './world.ts';
export function handle(data: unknown) {
  if (
    !data ||
    typeof data !== 'object' ||
    !('stage' in data) ||
    !('tapes' in data) ||
    !Array.isArray(data.tapes) ||
    typeof data.stage !== 'number' ||
    Object.keys(data).length !== 2
  )
    throw Error('format');
  return verify(data.stage, data.tapes);
}
