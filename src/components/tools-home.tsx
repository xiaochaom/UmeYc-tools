import { ButtonItem, PanelSection, PanelSectionRow } from '@decky/ui';

interface ToolsHomeProps {
  onOpenClipboard: () => void;
}

export const ToolsHome = ({ onOpenClipboard }: ToolsHomeProps) => (
  <>
    <PanelSection title="UmeYc 工具集">
      <PanelSectionRow>
        <div style={{ fontSize: 14, lineHeight: 1.5, opacity: 0.8 }}>
          为 Steam Deck 提供日常使用的小工具。
        </div>
      </PanelSectionRow>
      <PanelSectionRow>
        <ButtonItem layout="below" onClick={onOpenClipboard}>
          手机扫码输入
        </ButtonItem>
      </PanelSectionRow>
      <PanelSectionRow>
        <div style={{ fontSize: 12, opacity: 0.65 }}>
          扫码后在手机输入文本，一次提交即可写入 Deck 剪贴板。
        </div>
      </PanelSectionRow>
    </PanelSection>
  </>
);
