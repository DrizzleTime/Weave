import { Button, Popconfirm, Space, TableColumnsType, Tag, Typography } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import { StudyWordEntry } from '@/shared/types';
import { WordSource } from '@/shared/storage';
import { formatSource, formatTime } from './utils';
import { CustomRow, LearnedRow, MasteredRow } from './types';

const { Text } = Typography;

export function createLearnedColumns(): TableColumnsType<LearnedRow> {
  return [
    { title: '中文', dataIndex: 'chinese', width: 120 },
    { title: '英文', dataIndex: 'english', width: 140 },
    { title: '音标', dataIndex: 'phonetic', width: 120 },
    {
      title: '来源',
      dataIndex: 'source',
      width: 120,
      render: (source: WordSource | undefined) => {
        const info = formatSource(source);
        return <Tag color={info.color}>{info.text}</Tag>;
      },
    },
    { title: '次数', dataIndex: 'count', width: 70 },
    {
      title: '最近出现',
      dataIndex: 'lastSeenAt',
      width: 140,
      render: (ts: number) => formatTime(ts),
    },
  ];
}

export function createMasteredColumns(options: {
  onRemove: (english: string) => void;
}): TableColumnsType<MasteredRow> {
  return [
    { title: '英文', dataIndex: 'english' },
    {
      title: '标记时间',
      dataIndex: 'masteredAt',
      render: (ts: number) => formatTime(ts),
      width: 180,
    },
    {
      title: '操作',
      width: 120,
      render: (_, row: MasteredRow) => (
        <Popconfirm
          title={`确认移除「${row.english}」？移除后该词会重新被替换。`}
          okText="移除"
          cancelText="取消"
          onConfirm={() => options.onRemove(row.english)}
        >
          <Button danger size="small" icon={<DeleteOutlined />}>
            移除
          </Button>
        </Popconfirm>
      ),
    },
  ];
}

export function createCustomColumns(options: {
  onRemove: (chinese: string) => void;
}): TableColumnsType<CustomRow> {
  return [
    { title: '中文', dataIndex: 'chinese', width: 160 },
    { title: '英文', dataIndex: 'english', width: 160 },
    { title: '音标', dataIndex: 'phonetic', width: 140 },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      render: (ts: number) => formatTime(ts),
      width: 160,
    },
    {
      title: '操作',
      width: 120,
      render: (_, row: CustomRow) => (
        <Popconfirm
          title={`确认删除「${row.chinese}」？`}
          okText="删除"
          cancelText="取消"
          onConfirm={() => options.onRemove(row.chinese)}
        >
          <Button danger size="small" icon={<DeleteOutlined />}>
            删除
          </Button>
        </Popconfirm>
      ),
    },
  ];
}

export function createViewWordColumns(): TableColumnsType<StudyWordEntry> {
  return [
    {
      title: '英文',
      dataIndex: 'english',
      width: 150,
      render: (text: string) => <Text strong>{text}</Text>,
    },
    {
      title: '中文翻译',
      dataIndex: 'chinese',
      render: (chinese: string[]) => (
        chinese.length > 0 ? (
          <Space wrap>
            {chinese.map((value, index) => (
              <Tag key={index} color="green">{value}</Tag>
            ))}
          </Space>
        ) : (
          <Text type="secondary">未翻译</Text>
        )
      ),
    },
    {
      title: '音标',
      dataIndex: 'phonetic',
      width: 150,
      render: (phonetic: string | undefined) => (
        phonetic ? <Text type="secondary">{phonetic}</Text> : '-'
      ),
    },
    {
      title: '状态',
      width: 80,
      render: (_, record: StudyWordEntry) => (
        record.chinese.length > 0
          ? <Tag color="success">已翻译</Tag>
          : <Tag color="warning">待翻译</Tag>
      ),
    },
  ];
}
