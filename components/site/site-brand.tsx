import Image from "next/image"
import Link from "next/link"

export function SiteBrand({ eager = false }: { eager?: boolean }) {
  return (
    <Link className="brand" href="/">
      <Image
        src="/goapi.svg"
        alt=""
        width={30}
        height={30}
        loading={eager ? "eager" : "lazy"}
      />
      goapi
    </Link>
  )
}
