import { Button, Popconfirm, Space, Table } from 'antd';
import { RemoteBackupFile } from '@/shared/backup/types';
import { formatBytes, formatTime } from './utils';

type Props = {
  files: RemoteBackupFile[];
  loading: boolean;
  restoringId: string | null;
  deletingId: string | null;
  onRestore: (id: string) => void;
  onDelete: (id: string) => void;
};

const RemoteBackupTable: React.FC<Props> = ({
  files,
  loading,
  restoringId,
  deletingId,
  onRestore,
  onDelete,
}) => {
  return (
    <Table
      size="middle"
      rowKey="id"
      loading={loading}
      dataSource={files}
      pagination={{ pageSize: 8 }}
      columns={[
        { title: '文件名', dataIndex: 'name' },
        {
          title: '大小',
          dataIndex: 'size',
          width: 120,
          render: (size: number) => formatBytes(size),
        },
        {
          title: '时间',
          dataIndex: 'lastModified',
          width: 160,
          render: (ts: number) => formatTime(ts),
        },
        {
          title: '操作',
          key: 'actions',
          width: 220,
          render: (_: unknown, record: RemoteBackupFile) => (
            <Space>
              <Button size="small" loading={restoringId === record.id} onClick={() => onRestore(record.id)}>
                恢复
              </Button>
              <Popconfirm
                title="确认删除该备份？"
                okText="删除"
                cancelText="取消"
                onConfirm={() => onDelete(record.id)}
              >
                <Button size="small" danger loading={deletingId === record.id}>
                  删除
                </Button>
              </Popconfirm>
            </Space>
          ),
        },
      ]}
    />
  );
};

export default RemoteBackupTable;
