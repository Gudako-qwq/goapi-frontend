import { notFound } from "next/navigation"
import { Workspace } from "../_components/workspace"
import { isSection } from "@/lib/goapi"
export default async function Page({
  params,
}: PageProps<"/account/[[...section]]">) {
  const { section = [] } = await params
  const current = section[0] || "overview"
  if (section.length > 1 || !isSection(current)) notFound()
  return <Workspace section={current} />
}
