import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowUp, FiEdit3, FiScissors, FiX } from 'react-icons/fi';
import AdminIcon from './AdminIcon';
import '../../assets/css/hair-advisor.css';
import { AdvisorService, getHairAdvice, getPopularServices } from '../../api/hairAdvisorApi';

type Message = { id: number; role: 'assistant' | 'user'; text: string; services?: AdvisorService[] };
const priceFormatter = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const welcome: Message = {
  id: 0,
  role: 'assistant',
  text: 'Chào bạn! Mình là DHairBot, trợ lý kiểu tóc của DHair. Bạn muốn thay đổi diện mạo hay tìm một kiểu tóc dễ chăm sóc? Hãy chia sẻ ý tưởng của bạn nhé.',
};
const prompts = [
  'Kiểu tóc hợp khuôn mặt tròn',
  'Tóc mỏng nên chọn kiểu nào?',
  'Mình thích tóc ngắn, dễ chăm sóc',
];
function ServiceCard({ service }: { service: AdvisorService }) {
  return (
    <Link
      className="dh-advisor-service"
      to={`/dichvuchitiet/${encodeURIComponent(service.MADV.trim())}`}
    >
      <span className="dh-advisor-service-image" aria-hidden="true">
        <AdminIcon icon={FiScissors} />
        {service.HINH && (
          <img src={service.HINH} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />
        )}
      </span>
      <span className="dh-advisor-service-info">
        <strong>{service.TENDV}</strong>
        <span>{priceFormatter.format(service.GIADV)} · {service.THOIGIAN} phút</span>
        <span className="dh-advisor-service-link">Xem chi tiết →</span>
      </span>
    </Link>
  );
}

export default function HairAdvisor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [messages, setMessages] = useState<Message[]>([welcome]);
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');
  const requestRef = useRef<AbortController | null>(null);
  const nextId = useRef(1);
  const conversationRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [popularServices, setPopularServices] = useState<AdvisorService[]>([]);
  const [popularStatus, setPopularStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const controller = new AbortController();
    getPopularServices(controller.signal)
      .then((services) => {
        if (controller.signal.aborted) return;
        setPopularServices(services);
        setPopularStatus('ready');
      })
      .catch(() => {
        if (!controller.signal.aborted) setPopularStatus('error');
      });
    return () => controller.abort();
  }, []);

  useEffect(
    () => () => {
      requestRef.current?.abort();
    },
    [],
  );

  useEffect(() => {
    const conversation = conversationRef.current;
    if (open && conversation) {
      conversation.scrollTop = messages.length > 1 ? conversation.scrollHeight : 0;
    }
  }, [open, messages, isSending, error]);

  async function sendMessage(text: string) {
    const content = text.trim();
    if (!content || requestRef.current) return;
    const controller = new AbortController();
    requestRef.current = controller;
    setIsSending(true);
    setError('');
    const userId = nextId.current++;
    const userMessage: Message = { id: userId, role: 'user', text: content };
    // Bỏ lời chào tĩnh, chỉ gửi tối đa 9 cặp hỏi đáp gần nhất để giới hạn ngữ cảnh.
    const history = [...messages.filter((message) => message.id !== 0).slice(-18), userMessage];
    setMessages((current) => [...current, userMessage]);
    setDraft('');
    try {
      const { reply, services } = await getHairAdvice(
        history.map(({ role, text }) => ({ role, text })),
        controller.signal,
      );
      if (controller.signal.aborted) return;
      const assistantId = nextId.current++;
      setMessages((current) => [...current, { id: assistantId, role: 'assistant', text: reply, services }]);
    } catch (requestError) {
      if (controller.signal.aborted) return;
      setMessages((current) => current.filter((message) => message.id !== userId));
      setDraft(content);
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Chưa thể nhận phản hồi. Vui lòng thử lại.',
      );
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setIsSending(false);
      }
    }
  }

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    sendMessage(draft);
  }

  function resetConversation() {
    requestRef.current?.abort();
    requestRef.current = null;
    setIsSending(false);
    setError('');
    setMessages([welcome]);
    setDraft('');
    inputRef.current?.focus({ preventScroll: true });
  }

  return (
    <div className="dh-advisor-chat">
      <div className="dh-advisor-header">
        <img className="dh-advisor-avatar" src="/img/logoDHair_V1_1.png" alt="" />
        <div>
          <h3>DHairBot</h3>
          <p>Tư vấn kiểu tóc</p>
        </div>
        <button
          type="button"
          className="dh-advisor-reset"
          onClick={resetConversation}
          aria-label="Bắt đầu hội thoại mới"
          title="Hội thoại mới"
        >
          <AdminIcon icon={FiEdit3} aria-hidden="true" />
        </button>
        <button type="button" className="dh-advisor-close" onClick={onClose} aria-label="Đóng trò chuyện">
          <AdminIcon icon={FiX} aria-hidden="true" />
        </button>
      </div>
      <div className="dh-advisor-notice">
        <span>Gợi ý từ AI</span>
        <Link to="/datlich">Đặt lịch với stylist →</Link>
      </div>
      <div
        ref={conversationRef}
        className="dh-advisor-conversation"
        role="log"
        aria-label="Hội thoại tư vấn kiểu tóc"
        aria-live="polite"
        tabIndex={0}
      >
        <details className="dh-advisor-inspiration">
          <summary>Góc cảm hứng · Dịch vụ được dùng nhiều nhất</summary>
          {popularStatus === 'loading' && <p role="status">Đang tải dịch vụ…</p>}
          {popularStatus === 'error' && <p role="status">Chưa tải được dịch vụ phổ biến.</p>}
          {popularStatus === 'ready' && popularServices.length === 0 && (
            <p>Chưa có lượt sử dụng để xếp hạng.</p>
          )}
          {popularServices.map((service) => (
            <ServiceCard key={service.MADV} service={service} />
          ))}
        </details>
        {messages.map((message) => (
          <div
            key={message.id}
            className={`dh-advisor-message dh-advisor-message--${message.role}`}
          >
            <span>{message.role === 'user' ? 'Bạn' : 'DHairBot'}</span>
            <p>{message.text}</p>
            {message.services?.map((service) => (
              <ServiceCard key={service.MADV} service={service} />
            ))}
          </div>
        ))}
        {isSending && (
          <p className="dh-advisor-loading" role="status">
            DHairBot đang trả lời…
          </p>
        )}
        {messages.length === 1 && (
          <div className="dh-advisor-prompts">
            <span>BẠN CÓ THỂ BẮT ĐẦU VỚI</span>
            {prompts.map((prompt) => (
              <button key={prompt} type="button" onClick={() => sendMessage(prompt)}>
                {prompt}
                <span aria-hidden="true">↗</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <form className="dh-advisor-composer" onSubmit={submitMessage}>
        {error && (
          <div className="dh-advisor-error" role="alert">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => sendMessage(draft)}
              disabled={!draft.trim() || isSending}
            >
              Thử lại
            </button>
          </div>
        )}
        <div>
          <textarea
            ref={inputRef}
            aria-label="Tin nhắn tư vấn kiểu tóc"
            placeholder="Bạn muốn kiểu tóc như thế nào?"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={2}
            maxLength={1000}
            disabled={isSending}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                sendMessage(draft);
              }
            }}
          />
          <button type="submit" disabled={!draft.trim() || isSending} aria-label="Gửi tin nhắn">
            <AdminIcon icon={FiArrowUp} aria-hidden="true" />
          </button>
        </div>
        <p>
          Enter để gửi · Shift + Enter xuống dòng.
        </p>
      </form>
    </div>
  );
}
