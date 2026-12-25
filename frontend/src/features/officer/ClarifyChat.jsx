import React from 'react';
import { AlertCircle, ArrowUp, Landmark, MessageCircle, Sparkles, X } from 'lucide-react';
import { api } from '../../lib/api.js';
import './ClarifyChat.css';

const officerQuestions = [
  'What does the Income Agent check?',
  'What does “Awaiting review” mean?',
];

const applicantQuestions = [
  'What is my current KYC stage?',
  'What needs to happen before I can request financing?',
  'What does my financing request status mean?',
];

export function ClarifyChat({ selectedAgent, audience = 'officer' }) {
  const isApplicant = audience === 'applicant';
  const suggestedQuestions = isApplicant ? applicantQuestions : officerQuestions;
  const [open, setOpen] = React.useState(false);
  const [messages, setMessages] = React.useState([]);
  const [message, setMessage] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState('');
  const inputRef = React.useRef(null);
  const endRef = React.useRef(null);

  React.useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  React.useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, open]);

  async function sendMessage(event, suggestedMessage) {
    event?.preventDefault();
    const question = (suggestedMessage ?? message).trim();
    if (!question || sending) return;

    setMessage('');
    setError('');
    setMessages((current) => [...current, { role: 'user', content: question }]);
    setSending(true);
    try {
      const { data } = await api.post(
        isApplicant ? '/api/applicant/clarify' : '/api/officer/clarify',
        isApplicant ? { message: question } : { message: question, selected_agent: selectedAgent },
      );
      setMessages((current) => [...current, { role: 'assistant', content: data.answer }]);
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Clarify could not answer right now. Please try again.');
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  return <>
    {open && <section id="clarify-panel" className="clarify-panel" role="dialog" aria-modal="false" aria-labelledby="clarify-title">
      <header className="clarify-header">
        <span className="clarify-logo"><Landmark size={17} /></span>
        <div className="clarify-brand">
          <strong id="clarify-title">Clarify</strong>
          <span>{isApplicant ? 'Your Credify progress guide' : 'Credify assessment guide'}</span>
        </div>
        <button type="button" className="clarify-close" onClick={() => setOpen(false)} aria-label="Close Clarify"><X size={17} /></button>
      </header>

      <div className="clarify-messages" aria-live="polite">
        {!messages.length && <div className="clarify-welcome">
          <span className="clarify-welcome-icon"><Sparkles size={18} /></span>
          <h2>{isApplicant ? 'Understand your application' : 'What would you like clarified?'}</h2>
          <p>{isApplicant
            ? 'Ask about your KYC, financial profile, or financing-request stage.'
            : 'Ask about Credify, the agent workflow, or assessment terminology.'}</p>
          <div className="clarify-suggestions">
            {suggestedQuestions.map((question) => <button key={question} type="button" disabled={sending} onClick={() => sendMessage(null, question)}>{question}</button>)}
          </div>
        </div>}
        {messages.map((entry, index) => <div key={`${entry.role}-${index}`} className={`clarify-message clarify-message-${entry.role}`}>
          <span>{entry.content}</span>
        </div>)}
        {sending && <div className="clarify-message clarify-message-assistant clarify-typing"><span>Clarify is thinking…</span></div>}
        <div ref={endRef} />
      </div>

      <div className="clarify-compose">
        {error && <p className="clarify-error" role="alert"><AlertCircle size={14} />{error}</p>}
        <form onSubmit={sendMessage}>
          <textarea
            ref={inputRef}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) sendMessage(event);
            }}
            maxLength={1500}
            rows={2}
            disabled={sending}
            placeholder={isApplicant ? 'Ask about your application stages…' : 'Ask a general question…'}
            aria-label="Message Clarify"
          />
          <button type="submit" disabled={sending || !message.trim()} aria-label="Send message"><ArrowUp size={17} /></button>
        </form>
        <p>{isApplicant
          ? 'Your stage statuses and question are sent to NVIDIA. Don’t add personal details or financial amounts.'
          : 'Questions are sent to NVIDIA. Don’t include applicant names or financial details.'}</p>
      </div>
    </section>}

    <button
      type="button"
      className={`clarify-launcher ${open ? 'is-open' : ''}`}
      onClick={() => setOpen((current) => !current)}
      aria-expanded={open}
      aria-controls="clarify-panel"
    >
      {open ? <X size={18} /> : <MessageCircle size={19} />}
      <span>{open ? 'Close Clarify' : 'Ask Clarify'}</span>
    </button>
  </>;
}
