import { TOWN_PLACES } from "@/lib/domain";
import { tr } from "@/lib/i18n";
import { useApp } from "@/lib/app-context";

interface PlacePickerProps {
  id?: string;
  value: string;
  onChange: (place: string) => void;
  placeholder?: string;
  required?: boolean;
}

export function PlacePicker({ id, value, onChange, placeholder, required }: PlacePickerProps) {
  const { lang } = useApp();
  // Owner, 13 Dec 2026: no "Karimnagar" on any page. The town can still be typed; it is not shown as a quick choice.
  const quickPlaces = TOWN_PLACES.filter((p) => p.id !== "karimnagar").slice(0, 12);

  // Owner, 19 Dec 2026: "Keep only buttons" — towns are tap buttons only, no typing box or examples.
  const known = quickPlaces.some((p) => p.nameEn.toLowerCase() === value.trim().toLowerCase());
  void id;
  void placeholder;
  void required;

  return (
    <div className="flex flex-wrap gap-2">
      {value.trim() && !known && (
        <button type="button" className="min-h-11 rounded-xl border border-primary bg-primary px-3 text-sm font-bold text-primary-foreground">
          {value}
        </button>
      )}
      {quickPlaces.map((p) => {
        const active = value.trim().toLowerCase() === p.nameEn.toLowerCase();
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onChange(p.nameEn)}
            className={`min-h-11 rounded-xl border px-3 text-sm font-bold transition-colors ${
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-secondary text-secondary-foreground hover:border-primary"
            }`}
          >
            {lang === "te" ? p.nameTe : p.nameEn}
          </button>
        );
      })}
    </div>
  );
}
