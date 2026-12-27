import { view } from '@warfog/ravioli-next/views'

setRepresentation(({ data }) => ({
  alive: view(data.units).where(u => u.hp > 0),
}))
