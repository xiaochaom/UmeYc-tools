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

const writeClipboard = async (text: string) => {
  try {
    const clipboard = window.navigator.clipboard;
    if (!clipboard?.writeText) return false;
    await clipboard.writeText(text);
    return true;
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
          const copied = await writeClipboard(result.text || '');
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
              void writeClipboard(receivedText).then((copied) => {
                if (copied) {
                  setClipboardReady(true);
                  setMessage('内容已写入 Deck 剪贴板，可以回到需要粘贴的位置。');
                } else setMessage('写入剪贴板失败，请返回后重新扫码。');
              });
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
