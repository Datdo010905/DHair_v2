import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { FaRobot } from 'react-icons/fa';
import AdminIcon from './AdminIcon';
import HairAdvisor from './HairAdvisor';

export default function Chatbot1() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    // Các liên kết cũ tới trợ lý vẫn mở được cửa sổ chat.
    const openFromLink = location.hash === '#hair-advisor';
    if (openFromLink) setHasOpened(true);
    setOpen(openFromLink);
  }, [location]);

  useEffect(() => {
    if (open) panel.current?.focus({ preventScroll: true });
  }, [open]);

  function closeChat() {
    setOpen(false);
    launcher.current?.focus({ preventScroll: true });
  }

  return (
    <>
      <button
        id="chatbot"
        ref={launcher}
        type="button"
        title="DHairBot · Tư vấn kiểu tóc"
        aria-label={open ? 'Đóng DHairBot' : 'Mở DHairBot tư vấn kiểu tóc'}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="dhairbot-panel"
        onClick={() => {
          setHasOpened(true);
          setOpen(!open);
        }}
      >
        <AdminIcon icon={FaRobot} aria-hidden="true" focusable="false" />
      </button>
      <div
        id="dhairbot-panel"
        className="dh-advisor"
        role="dialog"
        aria-label="Trò chuyện với DHairBot"
        tabIndex={-1}
        ref={panel}
        hidden={!open}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            closeChat();
          }
        }}
      >
        {hasOpened && <HairAdvisor open={open} onClose={closeChat} />}
      </div>
    </>
  );
}
