import { useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { StandardTourId } from '../content/tours';
import {
  buildStandardTourRequest,
  formatStandardTourRequest,
  MONTH_LABELS,
  STANDARD_PROFILE_LABELS,
  type TravelMonth,
} from '../domain/standardTourPlans';
import '../styles/standard-trip.css';

interface StandardRequestFormProps {
  tourId: StandardTourId;
  month: TravelMonth;
  onBack: () => void;
}

export function StandardRequestForm({ tourId, month, onBack }: StandardRequestFormProps) {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [wishes, setWishes] = useState('');
  const [preparedSignature, setPreparedSignature] = useState<string | null>(null);
  const [copyMessage, setCopyMessage] = useState('');
  const summaryRef = useRef<HTMLTextAreaElement>(null);
  const request = useMemo(
    () => buildStandardTourRequest(tourId, month, { name, contact, wishes }),
    [tourId, month, name, contact, wishes],
  );
  const signature = JSON.stringify(request);
  const isPrepared = preparedSignature === signature;
  const summary = isPrepared ? formatStandardTourRequest(request) : '';

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPreparedSignature(signature);
    setCopyMessage('');
  }

  async function copySummary() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(summary);
      setCopyMessage('Сводка скопирована.');
    } catch {
      summaryRef.current?.focus();
      summaryRef.current?.select();
      setCopyMessage('Выделили сводку: скопируйте её вручную.');
    }
  }

  function downloadSummary() {
    const blob = new Blob([JSON.stringify(request, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `costa-rica-${tourId}-${month}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main className="standard-trip standard-request" aria-labelledby="standard-request-title">
      <div className="standard-trip-heading">
        <p className="standard-trip-eyebrow">
          {STANDARD_PROFILE_LABELS[tourId]} · {MONTH_LABELS[month]}
        </p>
        <h1 id="standard-request-title">Расскажите о вашей поездке</h1>
        <p>Артем Шувалов поможет доработать программу с учётом ваших пожеланий.</p>
      </div>
      <div className="standard-request-layout">
        <form className="standard-request-form" onSubmit={prepare}>
          <label>
            Как к вам обращаться
            <input
              name="name"
              autoComplete="name"
              value={name}
              maxLength={120}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label>
            Контакт для ответа
            <input
              name="contact"
              autoComplete="off"
              placeholder="Email или удобный мессенджер"
              value={contact}
              maxLength={300}
              onChange={(event) => setContact(event.target.value)}
            />
          </label>
          <label>
            Ваши пожелания
            <textarea
              name="wishes"
              rows={6}
              placeholder="Кто едет, что особенно интересно, какой отдых вы любите…"
              value={wishes}
              maxLength={10_000}
              onChange={(event) => setWishes(event.target.value)}
            />
          </label>
          <p className="standard-request-note">
            Отправка пока не подключена. Можно подготовить сводку, скопировать или скачать её.
            Контакты и пожелания остаются в вашем браузере до закрытия этой страницы.
          </p>
          <div className="standard-trip-actions">
            <button type="submit" className="standard-trip-primary">
              Подготовить пожелания
            </button>
            <button type="button" className="standard-trip-secondary" onClick={onBack}>
              К маршруту
            </button>
          </div>
        </form>
        <section className="standard-request-preview" aria-label="Сводка пожеланий">
          <h2>Ваша поездка</h2>
          <dl>
            <div>
              <dt>Формат</dt>
              <dd>{STANDARD_PROFILE_LABELS[tourId]}</dd>
            </div>
            <div>
              <dt>Месяц</dt>
              <dd>{MONTH_LABELS[month]}</dd>
            </div>
            <div>
              <dt>Точные даты</dt>
              <dd>Согласуем отдельно</dd>
            </div>
          </dl>
          {isPrepared ? (
            <>
              <label htmlFor="standard-request-summary">Подготовленная сводка</label>
              <textarea
                id="standard-request-summary"
                ref={summaryRef}
                readOnly
                value={summary}
                rows={13}
              />
              <div className="standard-trip-actions">
                <button type="button" className="standard-trip-secondary" onClick={copySummary}>
                  Скопировать
                </button>
                <button type="button" className="standard-trip-secondary" onClick={downloadSummary}>
                  Скачать JSON
                </button>
              </div>
              <p className="standard-request-feedback" role="status">
                {copyMessage || 'Сводка подготовлена. Она ещё не отправлена организатору.'}
              </p>
            </>
          ) : (
            <p className="standard-request-note">
              После подготовки здесь появятся маршрут и ваши пожелания.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
