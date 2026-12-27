import { view } from '@warfog/ravioli-next/views'
import { nomDe } from '@wizar/model'

setRepresentation(({ data }) => ({
  names: view(data.units).map(u => ({ name: nomDe(u) })),
}))
