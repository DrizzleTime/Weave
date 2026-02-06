import React, { ChangeEvent, useMemo } from 'react';
import { BookOutlined, SearchOutlined, UploadOutlined } from '@ant-design/icons';
import { Form, Input, Modal, Progress, Radio, Space, Table, Tag, Typography, Button } from 'antd';
import { parseWordListFromText, parseWordListWithTranslations } from '@/shared/storage';
import { StudyWordEntry, StudyWordList } from '@/shared/types';
import { createViewWordColumns } from './table-columns';
import { HIDDEN_INPUT_STYLE } from '@/options/components/common-styles';

const { Text } = Typography;

type ImportFormat = 'english' | 'bilingual';
type TranslateProgress = { current: number; total: number };

type WordListModalsProps = {
  fileInputRef: React.RefObject<HTMLInputElement | null>;

  importModalVisible: boolean;
  importName: string;
  importText: string;
  importFormat: ImportFormat;
  onImportNameChange: (value: string) => void;
  onImportTextChange: (value: string) => void;
  onImportFormatChange: (value: ImportFormat) => void;
  onOpenFilePicker: () => void;
  onImportFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onImportCancel: () => void;
  onImportSubmit: () => void;

  editModalVisible: boolean;
  editName: string;
  editWords: string;
  onEditNameChange: (value: string) => void;
  onEditWordsChange: (value: string) => void;
  onEditCancel: () => void;
  onEditSubmit: () => void;

  translating: boolean;
  translateProgress: TranslateProgress | null;

  viewModalVisible: boolean;
  viewingList: StudyWordList | null;
  viewSearchKeyword: string;
  filteredViewWords: StudyWordEntry[];
  onViewSearchChange: (value: string) => void;
  onViewCancel: () => void;
};

export const WordListModals: React.FC<WordListModalsProps> = ({
  fileInputRef,
  importModalVisible,
  importName,
  importText,
  importFormat,
  onImportNameChange,
  onImportTextChange,
  onImportFormatChange,
  onOpenFilePicker,
  onImportFileChange,
  onImportCancel,
  onImportSubmit,
  editModalVisible,
  editName,
  editWords,
  onEditNameChange,
  onEditWordsChange,
  onEditCancel,
  onEditSubmit,
  translating,
  translateProgress,
  viewModalVisible,
  viewingList,
  viewSearchKeyword,
  filteredViewWords,
  onViewSearchChange,
  onViewCancel,
}) => {
  const importPreviewCount = useMemo(() => {
    if (!importText.trim()) return 0;
    if (importFormat === 'english') {
      return parseWordListFromText(importText).length;
    }
    return parseWordListWithTranslations(importText).length;
  }, [importText, importFormat]);

  const editPreviewCount = useMemo(() => {
    if (!editWords.trim()) return 0;
    return parseWordListWithTranslations(editWords).length;
  }, [editWords]);

  const viewWordColumns = useMemo(() => createViewWordColumns(), []);

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.csv"
        style={HIDDEN_INPUT_STYLE}
        onChange={onImportFileChange}
      />

      <Modal
        title="导入词库"
        open={importModalVisible}
        onCancel={onImportCancel}
        onOk={onImportSubmit}
        okText="导入"
        cancelText="取消"
        width={600}
      >
        <Form layout="vertical">
          <Form.Item label="词库名称" required>
            <Input
              value={importName}
              onChange={(event) => onImportNameChange(event.target.value)}
              placeholder="输入词库名称，例如：CET-4 核心词汇"
            />
          </Form.Item>
          <Form.Item label="导入格式">
            <Radio.Group value={importFormat} onChange={(event) => onImportFormatChange(event.target.value)}>
              <Radio value="english">纯英文（需要后续 AI 翻译）</Radio>
              <Radio value="bilingual">中英对照（无需翻译）</Radio>
            </Radio.Group>
          </Form.Item>
          <Form.Item
            label="单词列表"
            required
            extra={
              importFormat === 'english'
                ? '每行一个英文单词，导入后可点击"翻译"按钮批量翻译'
                : '支持格式：英文,中文1,中文2 或 英文: 中文1, 中文2 或 Tab 分隔'
            }
          >
            <div style={{ marginBottom: 8 }}>
              <Button size="small" icon={<UploadOutlined />} onClick={onOpenFilePicker}>
                从文件导入
              </Button>
            </div>
            <Input.TextArea
              value={importText}
              onChange={(event) => onImportTextChange(event.target.value)}
              placeholder={
                importFormat === 'english'
                  ? 'apple\nbanana\norange\n...'
                  : 'apple: 苹果\nbanana: 香蕉\ndevelop: 发展, 开发, 研发\n...'
              }
              rows={12}
              style={{ fontFamily: 'monospace' }}
            />
            {importText && (
              <div style={{ marginTop: 8, color: '#666', fontSize: 12 }}>
                预览：{importPreviewCount} 个有效{importFormat === 'english' ? '单词' : '词条'}
              </div>
            )}
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="编辑词库"
        open={editModalVisible}
        onCancel={onEditCancel}
        onOk={onEditSubmit}
        okText="保存"
        cancelText="取消"
        width={600}
      >
        <Form layout="vertical">
          <Form.Item label="词库名称" required>
            <Input
              value={editName}
              onChange={(event) => onEditNameChange(event.target.value)}
              placeholder="输入词库名称"
            />
          </Form.Item>
          <Form.Item label="单词列表" required extra="格式：英文: 中文1, 中文2 或纯英文（无翻译）">
            <Input.TextArea
              value={editWords}
              onChange={(event) => onEditWordsChange(event.target.value)}
              rows={12}
              style={{ fontFamily: 'monospace' }}
              placeholder="develop: 发展, 开发, 研发&#10;country: 国家, 乡村&#10;apple&#10;..."
            />
            {editWords && (
              <div style={{ marginTop: 8, color: '#666', fontSize: 12 }}>预览：{editPreviewCount} 个有效词条</div>
            )}
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="正在翻译词库..." open={translating} footer={null} closable={false} width={400}>
        <div style={{ padding: '20px 0' }}>
          {translateProgress && (
            <>
              <Progress
                percent={Math.round((translateProgress.current / translateProgress.total) * 100)}
                status="active"
              />
              <div style={{ textAlign: 'center', marginTop: 12, color: '#666' }}>
                已翻译 {translateProgress.current} / {translateProgress.total} 个单词
              </div>
            </>
          )}
          <div style={{ textAlign: 'center', marginTop: 8, color: '#999', fontSize: 12 }}>
            请勿关闭此页面，翻译完成后将自动关闭
          </div>
        </div>
      </Modal>

      <Modal
        title={
          <Space>
            <BookOutlined />
            <span>{viewingList?.name}</span>
            <Tag color="blue">{viewingList?.words.length} 个单词</Tag>
          </Space>
        }
        open={viewModalVisible}
        onCancel={onViewCancel}
        footer={null}
        width={800}
      >
        <div style={{ marginBottom: 16 }}>
          <Input
            placeholder="搜索单词..."
            prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
            allowClear
            value={viewSearchKeyword}
            onChange={(event) => onViewSearchChange(event.target.value)}
            style={{ width: 300 }}
          />
          {viewSearchKeyword && (
            <Text type="secondary" style={{ marginLeft: 12 }}>
              找到 {filteredViewWords.length} 个匹配
            </Text>
          )}
        </div>
        <Table
          dataSource={filteredViewWords}
          rowKey="english"
          size="small"
          pagination={{ pageSize: 15, showSizeChanger: true, showTotal: (total) => `共 ${total} 个单词` }}
          scroll={{ y: 400 }}
          columns={viewWordColumns}
        />
      </Modal>
    </>
  );
};
