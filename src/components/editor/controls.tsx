import type { ButtonHTMLAttributes, ReactNode } from "react";

import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  active?: boolean;
}

/** Square icon button used across the bars and panels. */
export function IconButton({ label, active, className, children, ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-4",
        active && "bg-accent text-primary",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

interface ChipButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

/** Compact text button; `active` marks the current choice. */
export function ChipButton({ active, className, children, ...props }: ChipButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={active ?? false}
      className={cn(
        "inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-transparent px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-3.5",
        active && "border-primary/60 bg-accent text-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function PanelSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border-b border-border px-3 py-3">
      <div className="mb-2.5 flex h-5 items-center justify-between">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </h3>
        {action}
      </div>
      <div className="space-y-2.5">{children}</div>
    </section>
  );
}

export function NumberField({
  label,
  name,
  value,
  onChange,
  min,
  max,
}: {
  /** Short visible prefix, e.g. "X" */
  label: string;
  /** Accessible name, e.g. "Position X" */
  name: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <label className="flex h-8 min-w-0 items-center gap-2 rounded-md border border-border bg-muted px-2 text-xs focus-within:border-primary">
      <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{label}</span>
      <input
        type="number"
        aria-label={name}
        value={Number.isFinite(value) ? Math.round(value) : 0}
        min={min}
        max={max}
        onChange={(event) => {
          const next = event.target.valueAsNumber;
          if (Number.isFinite(next)) onChange(next);
        }}
        className="w-full min-w-0 bg-transparent font-mono tabular-nums text-foreground outline-hidden [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
    </label>
  );
}

export function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (value: number) => string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-foreground">{label}</span>
        <span className="font-mono tabular-nums text-muted-foreground">
          {format ? format(value) : Math.round(value)}
        </span>
      </div>
      <Slider
        aria-label={label}
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(values) => {
          const next = values[0];
          if (next !== undefined) onChange(next);
        }}
      />
    </div>
  );
}

export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex h-8 items-center justify-between gap-2 rounded-md border border-border bg-muted px-2 text-xs focus-within:border-primary">
      <span className="text-foreground">{label}</span>
      <span className="flex items-center gap-2">
        <span className="font-mono uppercase text-muted-foreground">{value}</span>
        <input
          type="color"
          aria-label={label}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="size-5 cursor-pointer rounded border border-border bg-transparent p-0"
        />
      </span>
    </label>
  );
}
