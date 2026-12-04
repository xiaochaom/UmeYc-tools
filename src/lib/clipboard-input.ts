import { callable } from '@decky/api';

export interface ClipboardInputSession {
  session_id: string;
  url: string;
  expires_in: number;
}

export type ClipboardInputStatus = {
  status: 'waiting' | 'receiving' | 'received' | 'expired';
  error?: string;
  text?: string;
};

export const startClipboardInput = callable<[], ClipboardInputSession>('start_clipboard_input');
export const getClipboardInputStatus = callable<[sessionId: string], ClipboardInputStatus>(
  'get_clipboard_input_status',
);
export const cancelClipboardInput = callable<[sessionId: string], void>('cancel_clipboard_input');
