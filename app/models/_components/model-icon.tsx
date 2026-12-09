import Image from "next/image"
import { Box } from "lucide-react"
import { ProviderIcon } from "@/components/shared/provider-icon"
import type { Model } from "@/lib/goapi"
import { modelBrand } from "@/lib/model-brand"

export function ModelIcon({
  model,
}: {
  model: Pick<Model, "name" | "platform">
}) {
  const brand = modelBrand(model)
  if (brand === "anthropic") {
    return <ProviderIcon platform={brand} className="model-icon" />
  }

  return (
    <span className="model-icon" aria-hidden="true">
      {brand ? (
        <Image src={`/providers/${brand}.svg`} alt="" width={25} height={25} />
      ) : (
        <Box size={22} />
      )}
    </span>
  )
}
