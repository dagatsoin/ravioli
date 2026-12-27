import { view } from '@warfog/ravioli-next'

setRepresentation(({ data }) => ({
  alive: view(data.units).where(u => u.hp > 0),
}))
