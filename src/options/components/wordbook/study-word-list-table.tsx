import React from 'react';
import { Button, Popconfirm, Space, Table, Tag } from 'antd';
import { CheckCircleOutlined, DeleteOutlined, EditOutlined, EyeOutlined } from '@ant-design/icons';
import { StudyWordEntry, StudyWordList } from '@/shared/types';
import { formatTime } from './utils';

type StudyWordListTableProps = {
  studyWordLists: StudyWordList[];
  activeWordListId?: string;
  translating: boolean;
  onActivate: (id: string | undefined) => void;
  onTranslate: (id: string) => void;
  onView: (list: StudyWordList) => void;
  onEdit: (list: StudyWordList) => void;
  onDelete: (id: string) => void;
};

export const StudyWordListTable: React.FC<StudyWordListTableProps> = ({
  studyWordLists,
  activeWordListId,
  translating,
  onActivate,
  onTranslate,
  onView,
  onEdit,
  onDelete,
}) => {
  return (
    <Table
      dataSource={studyWordLists}
      rowKey="id"
      pagination={false}
      columns={[
        {
          title: '词库名称',
          dataIndex: 'name',
          key: 'name',
          render: (name: string, record: StudyWordList) => (
            <Space>
              <span>{name}</span>
              {activeWordListId === record.id && <Tag color="green" icon={<CheckCircleOutlined />}>当前使用</Tag>}
            </Space>
          ),
        },
        {
          title: '单词数量',
          dataIndex: 'words',
          key: 'wordCount',
          width: 120,
          render: (words: StudyWordEntry[]) => {
            const translated = words.filter((item) => item.chinese.length > 0).length;
            const total = words.length;

            if (translated === total) {
              return <Tag color="green">{total} 个</Tag>;
            }

            return <Tag color="orange">{translated}/{total} 已翻译</Tag>;
          },
        },
        {
          title: '来源',
          dataIndex: 'source',
          key: 'source',
          width: 100,
          render: (source: 'local' | 'remote') => (
            <Tag color={source === 'local' ? 'blue' : 'purple'}>{source === 'local' ? '本地导入' : '联网下载'}</Tag>
          ),
        },
        {
          title: '创建时间',
          dataIndex: 'createdAt',
          key: 'createdAt',
          width: 160,
          render: (timestamp: number) => formatTime(timestamp),
        },
        {
          title: '操作',
          key: 'actions',
          width: 280,
          render: (_: unknown, record: StudyWordList) => {
            const untranslatedCount = record.words.filter((item) => item.chinese.length === 0).length;
            const allUntranslated = untranslatedCount === record.words.length;

            return (
              <Space>
                {activeWordListId === record.id ? (
                  <Button size="small" onClick={() => onActivate(undefined)}>
                    取消激活
                  </Button>
                ) : (
                  <Button
                    size="small"
                    type="primary"
                    onClick={() => onActivate(record.id)}
                    disabled={allUntranslated}
                    title={allUntranslated ? '请先翻译词库' : undefined}
                  >
                    激活
                  </Button>
                )}

                {untranslatedCount > 0 && (
                  <Button
                    size="small"
                    type="primary"
                    ghost
                    loading={translating}
                    onClick={() => onTranslate(record.id)}
                  >
                    翻译 ({untranslatedCount})
                  </Button>
                )}

                <Button size="small" icon={<EyeOutlined />} onClick={() => onView(record)} title="查看单词" />

                <Button size="small" icon={<EditOutlined />} onClick={() => onEdit(record)} title="编辑" />

                <Popconfirm
                  title="确定删除此词库？"
                  onConfirm={() => onDelete(record.id)}
                  okText="删除"
                  cancelText="取消"
                >
                  <Button size="small" danger icon={<DeleteOutlined />} title="删除" />
                </Popconfirm>
              </Space>
            );
          },
        },
      ]}
    />
  );
};
