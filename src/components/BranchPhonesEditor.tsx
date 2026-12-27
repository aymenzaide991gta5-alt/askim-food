import { Phone, Plus, Trash2 } from 'lucide-react';
import { MAX_BRANCH_PHONES } from '../utils/analytics';

interface BranchPhonesEditorProps {
  phones: string[];
  onChange: (nextPhones: string[]) => void;
  label?: string;
  compact?: boolean;
}

export function BranchPhonesEditor({
  phones,
  onChange,
  label = 'أرقام هاتف الفرع (حتى 5 أرقام)',
  compact = false,
}: BranchPhonesEditorProps) {
  const safePhones = phones.length > 0 ? phones : [''];
  const canAdd = safePhones.length < MAX_BRANCH_PHONES;

  function updateAt(index: number, value: string) {
    const next = [...safePhones];
    next[index] = value;
    onChange(next);
  }

  function addSlot() {
    if (!canAdd) return;
    onChange([...safePhones, '']);
  }

  function removeAt(index: number) {
    if (safePhones.length <= 1) {
      onChange(['']);
      return;
    }
    onChange(safePhones.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-2" data-testid="branch-phones-editor">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-300">
          <Phone className="h-3.5 w-3.5 text-[#f7e300]" aria-hidden="true" />
          {label}
        </span>
        <span className="font-latin text-xs font-bold text-[#f7e300] tabular-nums">
          {safePhones.length} / {MAX_BRANCH_PHONES}
        </span>
      </div>

      <div className="space-y-2">
        {safePhones.map((phone, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <span className="w-5 text-center font-latin text-xs font-bold text-neutral-400 tabular-nums shrink-0">
              {idx + 1}
            </span>
            <input
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => updateAt(idx, e.target.value)}
              placeholder={idx === 0 ? 'الرقم الرئيسي (مثال: 0655717523)' : `رقم إضافي ${idx + 1}`}
              aria-label={`رقم هاتف ${idx + 1}`}
              className={`min-w-0 flex-1 rounded-lg border border-white/15 bg-[#1d1d1d] px-3 ${
                compact ? 'py-1.5 text-xs' : 'py-2 text-sm'
              } text-white text-right placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none`}
            />
            {safePhones.length > 1 && (
              <button
                type="button"
                onClick={() => removeAt(idx)}
                aria-label={`حذف رقم هاتف ${idx + 1}`}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 text-red-400 hover:border-red-500/50 hover:bg-red-950/50 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
      </div>

      {canAdd && (
        <button
          type="button"
          onClick={addSlot}
          data-testid="add-branch-phone-btn"
          className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-[#f7e300]/50 bg-[#f7e300]/5 px-3 py-1.5 text-xs font-bold text-[#f7e300] hover:bg-[#f7e300]/15 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>إضافة رقم هاتف آخر ({MAX_BRANCH_PHONES - safePhones.length} متبقي)</span>
        </button>
      )}
    </div>
  );
}
