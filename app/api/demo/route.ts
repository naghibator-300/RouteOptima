import snapshot from '../../../public/sample-roads.json'
// Only the unchanged nine-stop Rebalance example uses this dated road snapshot.
export const dynamic='force-static'
export function GET(){return Response.json(snapshot)}
