import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/cn"
import { registerPrimary } from "@/lib/onePrimary"

/**
 * BUTTON · four variants, three heights.
 *
 * **Since 2026-12-22 (the round two redesign, `styles/sections.css`) the
 * primary IS a solid fill again, in the section's color**, and secondary is
 * the section's soft fill with its color as text. What made the old solid
 * fill wrong was 37 of them per screen plus an accent rail; the one-primary
 * budget (`registerPrimary`) and a section color that also names where you
 * are answer that. Neither carries a shadow: the redesign is flat, and the
 * fill is the boundary. The history below is why the fill was retired once.
 *
 * The fill was gone on purpose. This app had 37 solid-accent buttons, an accent
 * nav rail, accent icons and accent pills all on screen at once — the accent
 * was competing with itself, so nothing read as *the* action. The one loud
 * button on a screen is **tonal**: accent wash background, accent-as-text
 * label, no border. It is unmistakably the primary action without adding
 * another saturated surface.
 *
 * | Variant | Use |
 * |---|---|
 * | `primary`   | Exactly one per screen — the thing the user came to do |
 * | `secondary` | Everything else that needs a boundary |
 * | `ghost`     | Toolbars, icon-only, inline actions |
 * | `danger`    | Destructive, in menus and confirmations |
 *
 * Heights are the three control tokens (28 / 36 / 44) in rem, so they track the
 * global text-size setting. Under Cadence, the default theme, they are
 * 28 / 44 / 48 (`index.css`): the round two brief's 44px floor for `md`. `lg` is the only one that meets the 44px touch
 * floor, so it is used for empty-state calls to action **and for the full-width
 * submit at the foot of a form** — the button a phone user actually aims at.
 * Radius is `--radius-control`.
 *
 * `primary` and `secondary` carry `--shadow-raise`; `ghost` and `danger` do
 * not, and that is the whole emphasis system. A thing with a surface is a thing
 * you press; a thing without one is a thing you can press if you go looking.
 *
 * **`icon-sm` is 28px and cannot simply be grown to 44.** Measured across the
 * app, small icon buttons sit 0–6px apart — 338 pairs closer than 16px on
 * Trackers alone. Expanding their hit areas to 44px would make each target
 * overlap its neighbour's glyph, so taps would land on the wrong control. A
 * target that is small but accurate beats one that is large and wrong. Fixing
 * this needs spacing decisions per cluster, not a sweep over the primitive.
 *
 * The label reads verb-first, sentence case, one to three words — "Start fast",
 * "Log entry", "Add habit" — and matches the verb in its resulting toast.
 */
const buttonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap",
    // No `text-body` here: the body element already sets it, and stating it
    // would be one more class in the font-size group for the size variants to
    // fight with.
    "rounded-control font-medium",
    "transition-[background-color,border-color,transform] duration-(--dur-quick)",
    "active:scale-[0.97]",
    // Never removed. The global :focus-visible rule covers hand-rolled
    // controls; this keeps the ring identical on the button system itself.
    "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
    // Disabled is a last resort — prefer keeping a button enabled and
    // explaining on click. When it is used, it must not swallow pointer events
    // silently in a way that looks broken.
    "disabled:pointer-events-none disabled:opacity-40",
    "aria-invalid:border-destructive",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
  ].join(" "),
  {
    variants: {
      variant: {
        // Hover lifts rather than recolors: a lighter fill would spend the
        // label's contrast in the dark themes, where the fill is a light tint.
        primary: "bg-sec-fill text-sec-on-fill hover:shadow-lift",
        // A FILL, not an outline. This was `border border-line-strong
        // bg-transparent` — a hairline rectangle on the page colour, which is
        // the single most-repeated control in the app and the one that made
        // every screen read as a 1990s form. It now sits a rung above whatever
        // contains it and carries the same raise as a card, so it looks like
        // something you can press. No border: the fill separates it.
        // Since 2026-12-22 the soft section fill, with the section's color as
        // text (`npm run contrast` checks the pair in every theme).
        secondary: "bg-sec-soft text-sec-text hover:shadow-raise",
        ghost: "bg-transparent text-fg-2 hover:bg-ink-2 hover:text-fg-1",
        danger: "bg-transparent text-danger-text hover:bg-danger-wash",
      },
      size: {
        // `text-[length:…]` rather than `text-label`: `cn` runs tailwind-merge,
        // which cannot tell a custom `text-label` (a size) from a custom
        // `text-brand-text` (a colour), so the size class silently won and a
        // small primary button rendered in the foreground colour instead of the
        // accent. Stating it as an explicit length puts it in the font-size
        // group, where it belongs, and the variant's colour survives.
        sm: "h-[var(--h-control-sm)] px-2.5 text-[length:var(--text-label)]",
        md: "h-[var(--h-control)] px-3.5",
        lg: "h-[var(--h-control-lg)] px-5",
        icon: "h-[var(--h-control)] w-[var(--h-control)] px-0",
        "icon-sm": "h-[var(--h-control-sm)] w-[var(--h-control-sm)] px-0",
        "icon-lg": "h-[var(--h-control-lg)] w-[var(--h-control-lg)] px-0",
      },
    },
    defaultVariants: {
      // Deliberately NOT `primary`. A bare <Button> used to be a solid accent
      // fill, which is how this app ended up with 31 of them; the safe default
      // is the quiet one, and a primary has to be asked for.
      variant: "secondary",
      size: "md",
    },
  }
)

function Button({
  className,
  variant = "secondary",
  size = "md",
  asChild = false,
  primaryScope,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    /**
     * Which budget a `primary` counts against. Omit on a page — it charges the
     * current view, which is what "one primary per screen" means. Pass
     * `SHELL_SCOPE` for chrome that mounts on every view: the header's Quick add
     * is a primary and used to occupy one arbitrary page's budget for the life of
     * the app. Ignored for every other variant.
     */
    primaryScope?: string
  }) {
  const Comp = asChild ? Slot.Root : "button"

  // Dev-only: count mounted primaries per view and warn when a screen has two.
  // No-op (and tree-shaken) in production.
  React.useEffect(() => {
    if (variant !== "primary") return
    return registerPrimary(primaryScope)
  }, [variant, primaryScope])

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

// eslint-disable-next-line react-refresh/only-export-components -- vendored shadcn file; `shadcn add` regenerates it, so keep the upstream export shape
export { Button, buttonVariants }
