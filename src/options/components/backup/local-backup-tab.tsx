import React, { ChangeEvent } from 'react';
import { Button, Space, Typography } from 'antd';
import { DownloadOutlined, UploadOutlined } from '@ant-design/icons';
import { FULL_WIDTH_STYLE, HIDDEN_INPUT_STYLE } from '@/options/components/common-styles';

const { Text } = Typography;

type LocalBackupTabProps = {
  importing: boolean;
  exporting: boolean;
  onExport: () => void;
  onSelectFile: (event: ChangeEvent<HTMLInputElement>) => void;
};

const LocalBackupTab: React.FC<LocalBackupTabProps> = ({ importing, exporting, onExport, onSelectFile }) => {
  return (
    <Space direction="vertical" size={12} style={FULL_WIDTH_STYLE}>
      <Text type="secondary">全量备份包含：设置、学习统计、翻译缓存、词库（学习词库/自定义词库）。</Text>

      <Space wrap>
        <Button type="primary" icon={<DownloadOutlined />} loading={exporting} onClick={onExport}>
          导出备份
        </Button>

        <label>
          <input
            type="file"
            accept="application/json"
            style={HIDDEN_INPUT_STYLE}
            onChange={onSelectFile}
            disabled={importing}
          />
          <Button icon={<UploadOutlined />} loading={importing}>
            导入备份
          </Button>
        </label>
      </Space>
    </Space>
  );
};

export default LocalBackupTab;
