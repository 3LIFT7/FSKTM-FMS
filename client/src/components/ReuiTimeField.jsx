import { useId } from 'react';
import { Field, FieldLabel } from '@/components/ui/field';
import {
  TimePicker,
  TimePickerClear,
  TimePickerColumns,
  TimePickerConfirm,
  TimePickerContent,
  TimePickerFooter,
  TimePickerInput,
  TimePickerNow,
} from '@/components/reui/time-picker';

/**
 * Ant Design Form-compatible wrapper around ReUI TimePicker.
 * Preserves 24-hour "HH:mm" string values (or null when cleared).
 */
export default function ReuiTimeField({
  value,
  onChange,
  label,
  id,
  hourCycle = 24,
  minuteStep = 15,
  min,
  max,
  disabled = false,
  placeholder,
  'aria-labelledby': ariaLabelledBy,
  'aria-invalid': ariaInvalid,
  className,
}) {
  const generatedId = useId();
  const pickerId = id ?? `time-picker-${generatedId}`;
  const labelId = `${pickerId}-label`;

  return (
    <Field className={className}>
      {label && (
        <FieldLabel id={labelId} htmlFor={pickerId}>
          {label}
        </FieldLabel>
      )}
      <TimePicker
        id={pickerId}
        value={value ?? null}
        onValueChange={(next) => onChange?.(next)}
        hourCycle={hourCycle}
        minuteStep={minuteStep}
        min={min}
        max={max}
        disabled={disabled}
        invalid={Boolean(ariaInvalid)}
        placeholder={placeholder}
        aria-labelledby={label ? labelId : ariaLabelledBy}
      >
        <TimePickerInput className="w-full" />
        <TimePickerContent>
          <TimePickerColumns />
          <TimePickerFooter>
            <TimePickerNow />
            <TimePickerClear />
            <TimePickerConfirm />
          </TimePickerFooter>
        </TimePickerContent>
      </TimePicker>
    </Field>
  );
}
