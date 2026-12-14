import { cn } from "@/lib/utils";
import { RepVanIllustration } from "./RepVanIllustration";

export interface RepCarHeroProps {
  subtitle: string;
  title?: string;
  className?: string;
}

/** Dark navy "car warehouse" hero — same self-contained dark-accent-block
 * pattern as the homepage HeroBanner (bg-chrome inside an otherwise light
 * page). The only motion is the van's idle float (from RepVanIllustration)
 * and a looping dashed "road line" underneath it — both pure CSS. */
export function RepCarHero({ subtitle, title = "مخزن السيارة", className }: RepCarHeroProps) {
  return (
    <div
      className={cn(
        "overview relative overflow-hidden rounded-2xl bg-chrome p-5 sm:px-7",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-16 -top-16 h-56 w-56 rounded-full bg-gold-champagne/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -start-16 h-56 w-56 rounded-full bg-gold-light/10 blur-3xl"
      />

      <div className="relative flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-wide text-gold-champagne">Ovi Mobile</p>
          <h2 className="mt-1 text-xl font-bold text-white md:text-2xl">{title}</h2>
          <p className="mt-2 max-w-md text-sm text-slate-200">{subtitle}</p>
        </div>

        <div className="relative hidden w-32 shrink-0 sm:block">
          <RepVanIllustration className="relative z-10 w-full drop-shadow-xl" />
          <div
            aria-hidden="true"
            className="absolute inset-x-6 bottom-1 h-1 animate-road-line rounded-full opacity-60"
            style={{
              backgroundImage:
                "repeating-linear-gradient(90deg, rgba(255,255,255,0.5) 0px, rgba(255,255,255,0.5) 10px, transparent 10px, transparent 22px)",
            }}
          />
        </div>
      </div>
    </div>
  );
}
