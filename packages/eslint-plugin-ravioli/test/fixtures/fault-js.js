import { view } from '@warfog/ravioli-next/views'

setRepresentation(({ data }) => {
  const me = data.player
  return { near: view(data.units).where(u => u.x < me.x) }
})
