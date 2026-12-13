import { KARIMNAGAR_PLACES } from "@/lib/domain";
import { tr } from "@/lib/i18n";
import { useApp } from "@/lib/app-context";
import { VoiceInput } from "./VoiceInput";

interface PlacePickerProps {
  id?: string;
  value: string;
  onChange: (place: string) => void;
  placeholder?: string;
  required?: boolean;
}

export function PlacePicker({ id, value, onChange, placeholder, required }: PlacePickerProps) {
  const { lang } = useApp();
  const quickPlaces = KARIMNAGAR_PLACES.slice(0, 8);

  return (
    <div className="space-y-2.5">
      <VoiceInput
        {...(id !== undefined ? { id } : {})}
        value={value}
        onChange={onChange}
        {...(required !== undefined ? { required } : {})}
        placeholder={
          placeholder ?? (tr(lang, "ఉదా: కరీంనగర్, హుజూరాబాద్, జమ్మికుంట", "e.g. Karimnagar Town, Huzurabad"))
        }
      />
      <div className="flex flex-wrap gap-2">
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
    </div>
  );
}
