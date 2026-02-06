import React, { useMemo } from 'react';
import {
  Button,
  Card,
  Empty,
  Input,
  Popconfirm,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import {
  BookOutlined,
  CloudDownloadOutlined,
  DeleteOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import {
  createCustomColumns,
  createLearnedColumns,
  createMasteredColumns,
} from '@/options/components/wordbook/table-columns';
import { formatTime } from '@/options/components/wordbook/utils';
import { StudyWordListTable } from '@/options/components/wordbook/study-word-list-table';
import { WordListModals } from '@/options/components/wordbook/word-list-modals';
import { useWordbookPage } from '@/options/hooks/use-wordbook-page';
import { FULL_WIDTH_STYLE } from '@/options/components/common-styles';

const { Text } = Typography;

const WordbookPage: React.FC = () => {
  const {
    loading,
    learned,
    custom,
    mastered,
    cacheSummary,
    filteredLearned,
    filteredMastered,
    filteredCustom,
    searchKeyword,
    setSearchKeyword,

    customChinese,
    customEnglish,
    customPhonetic,
    setCustomChinese,
    setCustomEnglish,
    setCustomPhonetic,

    settings,
    studyWordLists,

    importModalVisible,
    importName,
    importText,
    importFormat,
    setImportName,
    setImportText,
    setImportFormat,

    editModalVisible,
    editName,
    editWords,
    setEditName,
    setEditWords,

    translating,
    translateProgress,

    viewModalVisible,
    viewingList,
    viewSearchKeyword,
    filteredViewWords,
    setViewSearchKeyword,

    fileInputRef,

    load,
    saveCustom,
    removeCustom,
    clearCache,
    clearLearned,
    removeMastered,
    clearAllMastered,

    openImportModal,
    closeImportModal,
    openFilePicker,
    handleFileImport,
    handleImportWordList,

    handleTranslateWordList,
    handleDeleteWordList,
    handleActivateWordList,
    handleEditWordList,
    closeEditModal,
    handleSaveEditWordList,

    handleViewWordList,
    closeViewModal,
  } = useWordbookPage();

  const learnedColumns = useMemo(() => createLearnedColumns(), []);
  const masteredColumns = useMemo(
    () => createMasteredColumns({ onRemove: (english) => void removeMastered(english) }),
    [removeMastered]
  );
  const customColumns = useMemo(
    () => createCustomColumns({ onRemove: (chinese) => void removeCustom(chinese) }),
    [removeCustom]
  );

  return (
    <div className="page-container">
      <Card
        title="词库"
        bordered={false}
        extra={
          <Space>
            <Input
              placeholder="搜索中文/英文..."
              prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
              allowClear
              value={searchKeyword}
              onChange={(event) => setSearchKeyword(event.target.value)}
              style={{ width: 200 }}
            />
            <Button icon={<ReloadOutlined />} onClick={() => void load()} loading={loading}>
              刷新
            </Button>
          </Space>
        }
      >
        <Tabs
          items={[
            {
              key: 'learned',
              label: `出现记录 (${searchKeyword ? `${filteredLearned.length}/${learned.length}` : learned.length})`,
              children: (
                <Space direction="vertical" size={12} style={FULL_WIDTH_STYLE}>
                  <Space wrap>
                    <Popconfirm title="确认清空出现记录？" okText="清空" cancelText="取消" onConfirm={clearLearned}>
                      <Button danger icon={<DeleteOutlined />}>
                        清空
                      </Button>
                    </Popconfirm>
                    <Text type="secondary">自动记录本插件实际替换过的词。</Text>
                  </Space>

                  <Table
                    size="middle"
                    rowKey="chinese"
                    loading={loading}
                    dataSource={filteredLearned}
                    pagination={{ pageSize: 10 }}
                    columns={learnedColumns}
                  />
                </Space>
              ),
            },
            {
              key: 'mastered',
              label: `已学会 (${searchKeyword ? `${filteredMastered.length}/${mastered.length}` : mastered.length})`,
              children: (
                <Space direction="vertical" size={12} style={FULL_WIDTH_STYLE}>
                  <Space wrap>
                    <Popconfirm
                      title="确认清空已学会词库？清空后这些词会重新被替换为英文。"
                      okText="清空"
                      cancelText="取消"
                      onConfirm={clearAllMastered}
                    >
                      <Button danger icon={<DeleteOutlined />}>
                        清空
                      </Button>
                    </Popconfirm>
                    <Text type="secondary">在悬浮窗口中点击"已学会"标记的词汇，下次不会再被替换。</Text>
                  </Space>

                  <Table
                    size="middle"
                    rowKey="key"
                    loading={loading}
                    dataSource={filteredMastered}
                    pagination={{ pageSize: 10 }}
                    columns={masteredColumns}
                  />
                </Space>
              ),
            },
            {
              key: 'custom',
              label: `自定义词库 (${searchKeyword ? `${filteredCustom.length}/${custom.length}` : custom.length})`,
              children: (
                <Space direction="vertical" size={12} style={FULL_WIDTH_STYLE}>
                  <Text type="secondary">自定义词库会优先应用（同名中文会覆盖 AI 的翻译）。</Text>

                  <Space wrap>
                    <Input
                      value={customChinese}
                      onChange={(event) => setCustomChinese(event.target.value)}
                      placeholder="中文（必填）"
                      style={{ width: 180 }}
                    />
                    <Input
                      value={customEnglish}
                      onChange={(event) => setCustomEnglish(event.target.value)}
                      placeholder="英文（必填）"
                      style={{ width: 180 }}
                    />
                    <Input
                      value={customPhonetic}
                      onChange={(event) => setCustomPhonetic(event.target.value)}
                      placeholder="音标（可选）"
                      style={{ width: 160 }}
                    />
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => void saveCustom()}>
                      添加/覆盖
                    </Button>
                  </Space>

                  <Table
                    size="middle"
                    rowKey="chinese"
                    loading={loading}
                    dataSource={filteredCustom}
                    pagination={{ pageSize: 10 }}
                    columns={customColumns}
                  />
                </Space>
              ),
            },
            {
              key: 'cache',
              label: `缓存 (${cacheSummary.count})`,
              children: (
                <Space direction="vertical" size={12} style={FULL_WIDTH_STYLE}>
                  <Space wrap>
                    <Popconfirm title="确认清空缓存？" okText="清空" cancelText="取消" onConfirm={clearCache}>
                      <Button danger icon={<DeleteOutlined />}>
                        清空缓存
                      </Button>
                    </Popconfirm>
                    <Tag color="blue">条目：{cacheSummary.count}</Tag>
                    <Tag color="geekblue">最近：{cacheSummary.latest ? formatTime(cacheSummary.latest) : '-'}</Tag>
                  </Space>

                  <Text type="secondary">缓存用于避免对同一段文本重复调用 AI。清空后会重新请求。</Text>
                </Space>
              ),
            },
            {
              key: 'study',
              label: (
                <Space>
                  <BookOutlined />
                  <span>单词本 ({studyWordLists.length})</span>
                </Space>
              ),
              children: (
                <Space direction="vertical" size={16} style={FULL_WIDTH_STYLE}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text type="secondary">导入中英对照词库后，可直接在网页中替换中文为英文，无需每次调用 AI</Text>
                    <Space>
                      <Button icon={<UploadOutlined />} onClick={openImportModal}>
                        导入词库
                      </Button>
                      <Button icon={<CloudDownloadOutlined />} disabled title="后端开发中，敬请期待">
                        联网下载
                      </Button>
                    </Space>
                  </div>

                  {studyWordLists.length === 0 ? (
                    <Empty description="暂无词库，点击上方按钮导入" style={{ padding: '60px 0' }} />
                  ) : (
                    <StudyWordListTable
                      studyWordLists={studyWordLists}
                      activeWordListId={settings?.activeWordListId}
                      translating={translating}
                      onActivate={(id) => void handleActivateWordList(id)}
                      onTranslate={(id) => void handleTranslateWordList(id)}
                      onView={handleViewWordList}
                      onEdit={handleEditWordList}
                      onDelete={(id) => void handleDeleteWordList(id)}
                    />
                  )}
                </Space>
              ),
            },
          ]}
        />
      </Card>

      <WordListModals
        fileInputRef={fileInputRef}
        importModalVisible={importModalVisible}
        importName={importName}
        importText={importText}
        importFormat={importFormat}
        onImportNameChange={setImportName}
        onImportTextChange={setImportText}
        onImportFormatChange={setImportFormat}
        onOpenFilePicker={openFilePicker}
        onImportFileChange={handleFileImport}
        onImportCancel={closeImportModal}
        onImportSubmit={() => void handleImportWordList()}
        editModalVisible={editModalVisible}
        editName={editName}
        editWords={editWords}
        onEditNameChange={setEditName}
        onEditWordsChange={setEditWords}
        onEditCancel={closeEditModal}
        onEditSubmit={() => void handleSaveEditWordList()}
        translating={translating}
        translateProgress={translateProgress}
        viewModalVisible={viewModalVisible}
        viewingList={viewingList}
        viewSearchKeyword={viewSearchKeyword}
        filteredViewWords={filteredViewWords}
        onViewSearchChange={setViewSearchKeyword}
        onViewCancel={closeViewModal}
      />
    </div>
  );
};

export default WordbookPage;
