import { useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { TripPlan } from '../domain/types';
import {
  buildRequestPayload,
  getRequestApiConfig,
  isRequestApiConfigured,
  submitTripRequest,
} from '../api/client';
import { formatTripRequest } from '../api/format';
import type { TripRequestPayload, TripRequestResult } from '../api/types';

interface RequestFormProps {
  plan: TripPlan | null;
  disabled?: boolean;
  onClose?: () => void;
}

export function RequestForm({ plan, disabled = false, onClose }: RequestFormProps) {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [wishes, setWishes] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ signature: string; result: TripRequestResult } | null>(
    null,
  );
  const [prepared, setPrepared] = useState<{
    signature: string;
    payload: TripRequestPayload;
  } | null>(null);
  const [copyMessage, setCopyMessage] = useState('');
  const [manualCopy, setManualCopy] = useState(false);
  const inFlight = useRef(false);
  const cachedRequest = useRef<{ signature: string; payload: TripRequestPayload } | null>(null);
  const summaryRef = useRef<HTMLTextAreaElement>(null);
  const planSignature = useMemo(() => JSON.stringify(plan), [plan]);
  const signature = `${planSignature}\n${JSON.stringify({ name, contact, wishes })}`;
  const apiConfig = getRequestApiConfig();
  const configured = isRequestApiConfigured(apiConfig);
  const blocked = disabled || !plan || busy;
  const currentPrepared = !disabled && prepared?.signature === signature ? prepared.payload : null;
  const summary = useMemo(
    () => (currentPrepared ? formatTripRequest(currentPrepared) : ''),
    [currentPrepared],
  );
  const currentFeedback = !disabled && feedback?.signature === signature ? feedback.result : null;
  const isTooLong = name.length > 120 || contact.length > 300 || wishes.length > 10_000;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!plan || disabled || inFlight.current) return;
    setCopyMessage('');
    setManualCopy(false);
    if (isTooLong) {
      setFeedback({
        signature,
        result: {
          status: 'error',
          message:
            'Проверьте длину полей. Имя: до 120, контакт: до 300, пожелания: до 10 000 символов. Текст не обрезан.',
        },
      });
      return;
    }
    if (configured && !contact.trim()) {
      setFeedback({
        signature,
        result: { status: 'error', message: 'Укажите удобный контакт для ответа.' },
      });
      return;
    }
    try {
      const payload =
        cachedRequest.current?.signature === signature
          ? cachedRequest.current.payload
          : buildRequestPayload(plan, { name, contact, wishes });
      cachedRequest.current = { signature, payload };
      setPrepared({ signature, payload });
      inFlight.current = true;
      setBusy(true);
      const result = await submitTripRequest(payload, apiConfig);
      setFeedback({ signature, result });
    } catch (error) {
      setFeedback({
        signature,
        result: {
          status: 'error',
          message:
            error instanceof Error
              ? error.message
              : 'Не удалось подготовить заявку. Пожелания остались в форме.',
        },
      });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function copySummary() {
    if (!summary || disabled) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard-unavailable');
      await navigator.clipboard.writeText(summary);
      setCopyMessage('Маршрут и пожелания скопированы. Автоматической отправки не было.');
      setManualCopy(false);
    } catch {
      setCopyMessage('Копирование недоступно. Выделите текст заявки ниже и скопируйте вручную.');
      setManualCopy(true);
      summaryRef.current?.focus();
      summaryRef.current?.select();
    }
  }

  function downloadSummary() {
    if (!summary || disabled) return;
    const url = URL.createObjectURL(new Blob([summary], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'costa-rica-tour-request.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setCopyMessage('Текст заявки подготовлен для скачивания. Автоматической отправки не было.');
  }

  return (
    <section className="request-form" aria-labelledby="request-title">
      <div className="request-heading">
        <h2 id="request-title">Маршрут и ваши пожелания</h2>
        {onClose && (
          <button type="button" className="button button-secondary" onClick={onClose}>
            Закрыть
          </button>
        )}
      </div>
      <p className="status-note" id="request-mode-note">
        {configured
          ? 'Отправим предварительный маршрут и пожелания организатору для обсуждения. Это запрос, а не бронирование.'
          : 'Отправка пока не подключена. Можно подготовить заявку, проверить её и сохранить текст.'}
      </p>
      {!plan && <p className="status-note">Сначала составьте маршрут по датам и интересам.</p>}
      {disabled && plan && (
        <p className="status-note" role="status">
          Обновите маршрут после изменения дат или интересов. Ваши пожелания остаются в форме.
        </p>
      )}
      <form onSubmit={submit} aria-describedby="request-mode-note" noValidate>
        <div className="request-contact-grid">
          <label className="field" htmlFor="request-name">
            Как к вам обращаться <span className="field-optional">Необязательно</span>
            <input
              id="request-name"
              name="name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={busy}
              aria-invalid={name.length > 120}
            />
          </label>
          <label className="field" htmlFor="request-contact">
            Контакт для ответа{' '}
            <span className="field-optional">
              {configured ? 'Email или мессенджер' : 'Необязательно в этой версии'}
            </span>
            <input
              id="request-contact"
              name="contact"
              type="text"
              autoComplete="off"
              value={contact}
              onChange={(event) => setContact(event.target.value)}
              disabled={busy}
              aria-invalid={contact.length > 300}
            />
          </label>
        </div>
        <label className="field" htmlFor="request-wishes">
          Пожелания к поездке
          <textarea
            id="request-wishes"
            name="wishes"
            rows={5}
            value={wishes}
            onChange={(event) => setWishes(event.target.value)}
            disabled={busy}
            aria-describedby="request-wishes-hint"
            aria-invalid={wishes.length > 10_000}
            placeholder="С кем едете, что особенно хочется увидеть, какие дни оставить свободными?"
          />
        </label>
        <p className="field-hint" id="request-wishes-hint">
          До 10 000 символов. Пожелания и контакты не сохраняются в браузере.
        </p>
        <div className="request-actions">
          <button
            id="request-submit"
            className="button button-primary"
            type="submit"
            disabled={blocked}
            aria-busy={busy}
          >
            {busy
              ? 'Подготавливаем…'
              : configured
                ? 'Отправить организатору'
                : 'Подготовить заявку'}
          </button>
        </div>
      </form>
      {currentFeedback && (
        <p
          id="request-feedback"
          className={currentFeedback.status === 'error' ? 'form-error' : 'status-note'}
          role={currentFeedback.status === 'error' ? 'alert' : 'status'}
        >
          {currentFeedback.message}
        </p>
      )}
      {summary && (
        <div className="request-preview">
          <label className="field" htmlFor="request-summary">
            Текст заявки для проверки
            <textarea
              id="request-summary"
              ref={summaryRef}
              rows={manualCopy ? 12 : 7}
              value={summary}
              readOnly
            />
          </label>
          <div className="request-actions">
            <button
              id="request-copy"
              className="button button-secondary"
              type="button"
              onClick={() => void copySummary()}
              disabled={blocked}
            >
              Скопировать заявку
            </button>
            <button
              id="request-download"
              className="button button-secondary"
              type="button"
              onClick={downloadSummary}
              disabled={blocked}
            >
              Скачать текст
            </button>
          </div>
          {copyMessage && (
            <p className="status-note" role="status">
              {copyMessage}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export default RequestForm;
