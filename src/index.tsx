import { FaTools } from 'react-icons/fa';
import { quickAccessMenuClasses } from '@decky/ui';
import { definePlugin } from '@decky/api';
import { useState } from 'react';
import { ClipboardTool } from './components/clipboard-tool';
import { ToolsHome } from './components/tools-home';

const ToolsContent = () => {
  const [screen, setScreen] = useState<'home' | 'clipboard'>('home');
  return screen === 'clipboard' ? (
    <ClipboardTool onBack={() => setScreen('home')} />
  ) : (
    <ToolsHome onOpenClipboard={() => setScreen('clipboard')} />
  );
};

export default definePlugin(() => ({
  name: 'UmeYc-Tools',
  titleView: <div className={quickAccessMenuClasses.Title}>UmeYc 工具集</div>,
  icon: <FaTools />,
  content: <ToolsContent />,
}));
