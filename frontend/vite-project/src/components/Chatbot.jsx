import { useEffect, useRef, useState } from 'react';
import { useAdditional } from '../context/AdditionalContext.jsx';
import { sendChat } from '../services/api';

const WELCOME = [{ from: 'bot', text: 'Hi! Ask me anything about your cloud resources.' }];

// Lives in the Dashboard layout, so its messages stay when the middle page changes
function Chatbot() {
  const [messages, setMessages] = useState(WELCOME);
  const [text, setText] = useState('');
  const [thinking, setThinking] = useState(false);
  const listRef = useRef(null);
  const { additional, removeAdditional, clearAdditional } = useAdditional();

  // Always show the newest message
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, thinking]);

  async function send(e) {
    e.preventDefault();
    const message = text.trim();
    if (!message || thinking) return;

    clearAdditional();
    setMessages((old) => [...old, { from: 'user', text: message }]);
    setText('');
    setThinking(true);

    try {
      const data = await sendChat(message, additional);
      setMessages((old) => [...old, { from: 'bot', text: data.reply }]);
    } catch (err) {
      setMessages((old) => [...old, { from: 'bot', text: `Error: ${err.message}` }]);
    } finally {
      setThinking(false);
    }
  }

  return (
    <section className="chat">
      <div className="chat-head">
        <h2>Assistant</h2>
        <button className="btn btn-ghost btn-small" onClick={() => setMessages(WELCOME)}>Clear</button>
      </div>

      <div className="chat-list" ref={listRef}>
        {messages.map((m, i) => (
          <p key={i} className={`bubble ${m.from}`}>{m.text}</p>
        ))}
        {thinking && <p className="chat-thinking">thinking...</p>}
      </div>

      <div className="chat-additional">
        <span className="chat-additional-label">Additional</span>
        <div className="additional-list">
          {additional.length === 0 ? (
            <span className="additional-empty">No extra context added yet.</span>
          ) : (
            additional.map((item) => (
              <div key={item.id} className="additional-item">
                <div className="additional-item-top">
                  <span className="additional-title">{item.label}</span>
                  <button type="button" className="additional-remove" aria-label={`Remove ${item.label}`} onClick={() => removeAdditional(item.id)}>×</button>
                </div>
                <div className="additional-details">{item.details || 'No details available.'}</div>
              </div>
            ))
          )}
        </div>
      </div>

      <form className="chat-form" onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message" />
        <button className="btn btn-primary" type="submit">Send</button>
      </form>
    </section>
  );
}

export default Chatbot;