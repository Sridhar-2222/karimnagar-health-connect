import { Phone, MessageCircle } from "lucide-react";
import { useApp } from "@/lib/app-context";
import { t } from "@/lib/i18n";

interface ContactButtonsProps {
  phone: string;
  whatsappText: string;
}

export function ContactButtons({ phone, whatsappText }: ContactButtonsProps) {
  const { lang } = useApp();
  const digits = phone.replace(/\D/g, "");
  const waPhone = digits.length === 10 ? `91${digits}` : digits;
  const waHref = `https://wa.me/${waPhone}?text=${encodeURIComponent(whatsappText)}`;

  return (
    <div className="grid grid-cols-2 gap-2.5">
      <a
        href={`tel:+91${digits}`}
        className="tap-target flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-call px-3 text-sm font-extrabold text-call-foreground transition-opacity hover:opacity-90 sm:text-base"
      >
        <Phone className="size-5 shrink-0" />
        <span>{t("callBtn", lang)}</span>
      </a>
      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        className="tap-target flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-whatsapp px-3 text-sm font-extrabold text-whatsapp-foreground transition-opacity hover:opacity-90 sm:text-base"
      >
        <MessageCircle className="size-5 shrink-0" />
        <span>{t("whatsappBtn", lang)}</span>
      </a>
    </div>
  );
}
