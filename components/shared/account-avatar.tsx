"use client"

import Image from "next/image"
import { UserRound } from "lucide-react"
import { useState } from "react"

export function AccountAvatar({
  url,
  name,
  size,
  className,
}: {
  url?: string
  name: string
  size: number
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const supported =
    url && /^(https?:\/\/|data:image\/(?:jpeg|png|webp|gif);base64,)/i.test(url)
  const initial = Array.from(name.trim())[0]?.toLocaleUpperCase()

  return (
    <span className={className} aria-hidden="true">
      {supported && !failed ? (
        <Image
          src={url}
          alt=""
          width={size}
          height={size}
          unoptimized
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        initial || <UserRound size={18} />
      )}
    </span>
  )
}
