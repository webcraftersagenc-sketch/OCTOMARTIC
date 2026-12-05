import { useTranslation } from 'react-i18next';
import { WILAYAS } from '@shared/wilayas';
import { Select } from '@/components/ui/input';

export function WilayaSelect({
  value,
  onChange,
  id,
  includeAll,
  allLabel,
  className,
  disabled,
}: {
  value: number | undefined;
  onChange: (code: number | undefined) => void;
  id?: string;
  includeAll?: boolean;
  allLabel?: string;
  className?: string;
  disabled?: boolean;
}) {
  const { i18n } = useTranslation();
  const lang = i18n.language;
  return (
    <Select id={id} className={className} disabled={disabled} value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : undefined)}>
      {includeAll ? <option value="">{allLabel}</option> : <option value="" disabled>—</option>}
      {WILAYAS.map((w) => (
        <option key={w.code} value={w.code}>
          {String(w.code).padStart(2, '0')} - {lang === 'ar' ? w.nameAr : lang === 'fr' ? w.nameFr : w.nameEn}
        </option>
      ))}
    </Select>
  );
}
