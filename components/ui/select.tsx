"use client"

import { useI18n } from "@/lib/i18n/client"
import { Select } from "@base-ui/react/select"
import { Check, ChevronDown } from "lucide-react"

type SelectOption = { value: string; label: string }

export function SelectField({
  options,
  label,
  value,
  defaultValue,
  onValueChange,
  name,
  required,
  disabled,
  portalContainer,
  placeholder = "请选择",
}: {
  options: SelectOption[]
  label: string
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  name?: string
  required?: boolean
  disabled?: boolean
  portalContainer?: React.RefObject<HTMLElement | null>
  placeholder?: string
}) {
  const { t } = useI18n()
  return (
    <Select.Root
      items={options}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => {
        if (next !== null) onValueChange?.(next)
      }}
      name={name}
      required={required}
      disabled={disabled}
      modal={false}
    >
      <Select.Trigger className="select-field" aria-label={label}>
        <Select.Value
          className="select-value"
          render={(props) => (
            <span
              {...props}
              title={
                typeof props.children === "string" ? props.children : undefined
              }
            />
          )}
          placeholder={
            options.find((option) => option.value === "")?.label ??
            t(placeholder)
          }
        />
        <Select.Icon className="select-icon">
          <ChevronDown size={16} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal container={portalContainer}>
        <Select.Positioner
          className="select-positioner"
          side="bottom"
          align="start"
          sideOffset={4}
          alignItemWithTrigger={false}
        >
          <Select.Popup className="select-popup">
            <Select.List>
              {options.map((option) => (
                <Select.Item
                  key={option.value}
                  value={option.value}
                  className="select-option"
                >
                  <Select.ItemText
                    className="select-option-label"
                    title={option.label}
                  >
                    {option.label}
                  </Select.ItemText>
                  <Select.ItemIndicator>
                    <Check size={16} />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
