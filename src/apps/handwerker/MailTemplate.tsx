import { useEffect, useId, useMemo, useState } from 'react';
import { Copy, Mail, RotateCcw } from 'lucide-react';
import { readStorage, writeStorage } from '../../lib/hooks';
import { DEFAULT_FIELDS, mailBody, mailSubject, mailtoHref, type MailFields } from './mailText';
import type { HwText } from './texts';

const STORAGE_KEY = 'handwerker:mail:v1';

interface Stored {
  fields: MailFields;
  /** Kullanıcı metni elle değiştirdiyse saklanır; yoksa alanlardan üretilir. */
  custom: string | null;
}

export interface MailState {
  fields: MailFields;
  setField: (k: keyof MailFields, v: string) => void;
  subject: string;
  body: string;
  setBody: (v: string) => void;
  edited: boolean;
  reset: () => void;
}

export function useMailTemplate(): MailState {
  const [state, setState] = useState<Stored>(() => {
    const s = readStorage<Partial<Stored>>(STORAGE_KEY, {});
    return { fields: { ...DEFAULT_FIELDS, ...(s.fields ?? {}) }, custom: typeof s.custom === 'string' ? s.custom : null };
  });
  useEffect(() => writeStorage(STORAGE_KEY, state), [state]);

  return useMemo(() => {
    const generated = mailBody(state.fields);
    return {
      fields: state.fields,
      setField: (k, v) => setState((s) => ({ ...s, fields: { ...s.fields, [k]: v } })),
      subject: mailSubject(state.fields),
      body: state.custom ?? generated,
      setBody: (v) => setState((s) => ({ ...s, custom: v === mailBody(s.fields) ? null : v })),
      edited: state.custom !== null,
      reset: () => setState({ fields: DEFAULT_FIELDS, custom: null }),
    };
  }, [state]);
}

export default function MailTemplate({
  t,
  mail,
  onCopy,
}: {
  t: HwText;
  mail: MailState;
  onCopy: (text: string, btn: HTMLButtonElement) => void;
}) {
  const id = useId();
  const fields: { k: keyof MailFields; label: string; type?: string; mode?: 'decimal' | 'tel' }[] = [
    { k: 'area', label: t('fArea'), mode: 'decimal' },
    { k: 'place', label: t('fPlace') },
    { k: 'name', label: t('fName') },
    { k: 'phone', label: t('fPhone'), type: 'tel', mode: 'tel' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {fields.map((f) => (
          <label key={f.k} htmlFor={`${id}-${f.k}`} className="block text-sm font-semibold text-slate-700">
            {f.label}
            <input
              id={`${id}-${f.k}`}
              type={f.type ?? 'text'}
              inputMode={f.mode}
              className="hw-input mt-1"
              value={mail.fields[f.k]}
              onChange={(e) => mail.setField(f.k, e.target.value)}
            />
          </label>
        ))}
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-slate-700">{t('subject')}</span>
          <button type="button" className="hw-btn-ghost min-h-9 px-2.5 text-[13px]" onClick={(e) => onCopy(mail.subject, e.currentTarget)}>
            <Copy className="h-3.5 w-3.5" aria-hidden />
            {t('subjectCopy')}
          </button>
        </div>
        <p className="mt-1 rounded-xl bg-white px-3.5 py-2.5 text-[15px] font-semibold text-slate-900 ring-1 ring-slate-200">{mail.subject}</p>
      </div>

      <label htmlFor={`${id}-body`} className="block text-sm font-semibold text-slate-700">
        {t('mailText')}
        {mail.edited && <span className="ml-2 font-normal text-amber-700">· {t('mailEdited')}</span>}
        <textarea
          id={`${id}-body`}
          lang="de"
          className="hw-input mt-1 min-h-[340px] resize-y py-3 text-[15px] leading-relaxed"
          value={mail.body}
          onChange={(e) => mail.setBody(e.target.value)}
        />
      </label>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="hw-btn-primary" onClick={(e) => onCopy(mail.body, e.currentTarget)}>
          <Copy className="h-4 w-4" aria-hidden />
          {t('messageCopy')}
        </button>
        <a className="hw-btn-secondary" href={mailtoHref('', mail.subject, mail.body)}>
          <Mail className="h-4 w-4" aria-hidden />
          {t('mailOpen')}
        </a>
        <button type="button" className="hw-btn-ghost" onClick={mail.reset}>
          <RotateCcw className="h-4 w-4" aria-hidden />
          {t('mailReset')}
        </button>
      </div>
    </div>
  );
}
