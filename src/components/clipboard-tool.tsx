import { useEffect, useState } from 'react';
import { ButtonItem, DialogButton, PanelSection, PanelSectionRow } from '@decky/ui';
import { QrCode } from './qr-code';
import {
  cancelClipboardInput,
  getClipboardInputStatus,
  startClipboardInput,
  ClipboardInputSession,
} from '../lib/clipboard-input';

interface ClipboardToolProps {
  onBack: () => void;
}

const writeClipboard = (text: string) => {
  try {
    const targetWindow = window.top || window;
    const targetDocument = targetWindow.document;
    const textarea = targetDocument.createElement('textarea');
    textarea.textContent = text;
    textarea.readOnly = true;
    textarea.style.position = 'fixed';
    textarea.style.left = '-10000px';
    textarea.style.top = '0';
    targetDocument.body.appendChild(textarea);
    try {
      textarea.focus();
      textarea.select();
      const steamWindow = targetWindow as typeof window & {
        SteamClient?: { Browser?: { NotifyUserActivation?: () => void } };
      };
      steamWindow.SteamClient?.Browser?.NotifyUserActivation?.();
      return (
        typeof targetDocument.execCommand === 'function' && targetDocument.execCommand('copy')
      );
    } finally {
      textarea.remove();
    }
  } catch {
    return false;
  }
};

export const ClipboardTool = ({ onBack }: ClipboardToolProps) => {
  const [session, setSession] = useState<ClipboardInputSession | null>(null);
  const [message, setMessage] = useState('正在生成二维码…');
  const [received, setReceived] = useState(false);
  const [receivedText, setReceivedText] = useState('');
  const [clipboardReady, setClipboardReady] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let disposed = false;
    let sessionId: string | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cancel = () => {
      if (sessionId) void cancelClipboardInput(sessionId).catch(() => undefined);
    };
    const poll = async () => {
      if (!sessionId) return;
      try {
        const result = await getClipboardInputStatus(sessionId);
        if (disposed) return;
        if (result.status === 'received') {
          setReceived(true);
          setReceivedText(result.text || '');
          const copied = writeClipboard(result.text || '');
          if (!disposed && copied) {
            setClipboardReady(true);
            setMessage('内容已写入 Deck 剪贴板，可以回到需要粘贴的位置。');
          } else if (!disposed) {
            setMessage('内容已收到，请按下方按钮写入 Deck 剪贴板。');
          }
        } else if (result.status === 'expired') {
          setSession(null);
          setMessage('二维码已过期，请刷新后重新扫码。');
        } else {
          setMessage(result.status === 'receiving' ? '正在写入 Deck 剪贴板…' : '等待手机提交内容…');
          timer = setTimeout(() => void poll(), 1000);
        }
      } catch (error) {
        if (!disposed) {
          setSession(null);
          setMessage(`连接失败：${String(error)}`);
        }
      }
    };

    void startClipboardInput().then(
      (result) => {
        if (disposed) {
          void cancelClipboardInput(result.session_id).catch(() => undefined);
          return;
        }
        sessionId = result.session_id;
        setSession(result);
        void poll();
      },
      (error) => {
        if (!disposed) setMessage(`无法生成二维码：${String(error)}`);
      },
    );

    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      cancel();
    };
  }, [refresh]);

  return (
    <PanelSection title="手机输入">
      <PanelSectionRow>
        <div style={{ fontSize: 13, lineHeight: 1.5, opacity: 0.8 }}>
          手机和 Deck 连接同一 Wi-Fi，用相机扫描二维码，在手机上输入文本并提交。
        </div>
      </PanelSectionRow>
      {received && (
        <PanelSectionRow>
          <div style={{ fontSize: 12, opacity: 0.8, marginBottom: 6 }}>手机发送的内容</div>
          <textarea
            aria-label="手机发送的内容"
            readOnly
            value={receivedText}
            rows={5}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              resize: 'vertical',
              padding: 10,
              border: '1px solid #58667a',
              borderRadius: 6,
              background: '#252b35',
              color: '#fff',
              font: 'inherit',
            }}
          />
        </PanelSectionRow>
      )}
      <PanelSectionRow>
        {session && !received ? <QrCode value={session.url} /> : null}
        <div role="status" style={{ textAlign: 'center', margin: '8px 0', minHeight: 22 }}>
          {message}
        </div>
      </PanelSectionRow>
      <PanelSectionRow>
        <DialogButton
          disabled={!session && !message.includes('过期') && !message.includes('失败')}
          onClick={() => {
            setSession(null);
            setReceived(false);
            setReceivedText('');
            setClipboardReady(false);
            setMessage('正在生成二维码…');
            setRefresh((value) => value + 1);
          }}
          style={{ width: '100%' }}
        >
          刷新二维码
        </DialogButton>
      </PanelSectionRow>
      {received && !clipboardReady && (
        <PanelSectionRow>
          <DialogButton
            onClick={() => {
              const copied = writeClipboard(receivedText);
              if (copied) {
                setClipboardReady(true);
                setMessage('内容已写入 Deck 剪贴板，可以回到需要粘贴的位置。');
              } else setMessage('写入剪贴板失败，请确认 Steam 页面允许复制后重试。');
            }}
            style={{ width: '100%' }}
          >
            写入 Deck 剪贴板
          </DialogButton>
        </PanelSectionRow>
      )}
      <PanelSectionRow>
        <ButtonItem layout="below" onClick={onBack}>
          返回工具集
        </ButtonItem>
      </PanelSectionRow>
    </PanelSection>
  );
};
