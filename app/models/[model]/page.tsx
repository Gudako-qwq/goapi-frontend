import { ModelDetails } from "./_components/model-detail"
export default async function Page({ params }: PageProps<"/models/[model]">) {
  const { model } = await params
  return <ModelDetails id={model} />
}
