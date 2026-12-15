import { Dropdown } from 'primereact/dropdown';
import Column from '../layout/Column';
import { SelectItemOptionsType } from 'primereact/selectitem';
import { User } from '@/app/types/Database';
import { IconButton } from '../buttons/IconButton';
import styles from './Inputs.module.css';
import { X } from 'lucide-react';
import { nachNachname } from '@/app/utils/users';

interface Props {
  filter?: boolean;
  label?: string;
  maxWidth?: string | number | undefined;
  onChange: (value: string) => void;
  onClear?: () => void;
  options?: SelectItemOptionsType;
  optionDescription?: string;
  optionLabel: string;
  optionValue: string;
  placeholder?: string;
  showClear?: boolean;
  value: string | number;
}

interface UserProps {
  label?: string;
  maxWidth?: string | number;
  onChange: (value: User) => void;
  options?: SelectItemOptionsType;
  optionLabel?: string;
  placeholder?: string;
  value: User | null;
}

export function SelectLabel({
  filter = false,
  label,
  maxWidth,
  onChange,
  onClear,
  optionDescription,
  options,
  optionLabel,
  optionValue,
  placeholder,
  showClear = false,
  value,
}: Props) {
  const itemTemplate = (option: SelectItemOptionsType) => {
    const opt = option as Record<string, any>;
    return (
      <Column gap={4}>
        <span>{opt[optionLabel]}</span>
        {optionDescription && <span className="text-s">{opt[optionDescription]}</span>}
      </Column>
    );
  };

  return (
    <Column gap={4} maxWidth={maxWidth}>
      {label && <label>{label}</label>}
      <Dropdown
        filter={filter}
        itemTemplate={itemTemplate}
        onChange={(e) => onChange(e.value)}
        options={options}
        optionLabel={optionLabel}
        optionValue={optionValue}
        placeholder={placeholder}
        value={value}
      />
      {showClear && (
        <div className={styles.clearButton} style={{ right: 48 }}>
          <IconButton bg="transparent" icon={X} onClick={onClear} />
        </div>
      )}
    </Column>
  );
}

export function UserSelectLabel({ label, maxWidth, onChange, options, placeholder, value }: UserProps) {
  if (!options) return;
  const userOptions = options
    .map((a) => ({
      ...a,
      fullName: `${a.nachname}, ${a.vorname}`,
    }))
    .sort(nachNachname);

  const matchedValue = userOptions.find((o) => o.id === value?.id) ?? null;

  return (
    <Column gap={4} maxWidth={maxWidth}>
      {label && <label>{label}</label>}
      <Dropdown
        filter
        filterPlaceholder="Suchen"
        onChange={(e) => onChange(e.value)}
        options={userOptions}
        optionLabel="fullName"
        placeholder={placeholder}
        value={matchedValue}
      />
    </Column>
  );
}
