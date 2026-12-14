import { type FocusEvent, useState } from 'react';
import Input from '@/components/ui/input';

interface Props {
  value: number;
  onFocus: (event: FocusEvent) => void;
  onCommit: (value: number) => void;
}

// For required numbers: the typed text is kept while focused, so the field can be emptied and retyped.
export default function DraftNumberInput({ value, onFocus, onCommit }: Props) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <Input
      type="number"
      min={0}
      value={draft ?? value}
      onFocus={onFocus}
      onBlur={() => setDraft(null)}
      onChange={(event) => {
        const raw = event.target.value;
        setDraft(raw);
        const next = Number(raw);
        if (raw !== '' && Number.isFinite(next) && next >= 0) {
          onCommit(next);
        }
      }}
    />
  );
}
