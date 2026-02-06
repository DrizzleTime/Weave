import React, { useEffect, useState } from 'react';
import { Card, Col, Row, Spin, Statistic, Typography } from 'antd';
import { getSettings, getStats, getAiUsageStats, getActiveStudyWordList } from '@/shared/storage';
import { UserSettings, LearningStats, AiUsageStats, StudyWordList } from '@/shared/types';

const { Text } = Typography;

const DashboardPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [stats, setStats] = useState<LearningStats | null>(null);
  const [aiUsage, setAiUsage] = useState<AiUsageStats | null>(null);
  const [activeWordList, setActiveWordList] = useState<StudyWordList | null>(null);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    setLoading(true);
    const [settingsData, statsData, aiUsageData, wordList] = await Promise.all([
      getSettings(), 
      getStats(),
      getAiUsageStats(),
      getActiveStudyWordList(),
    ]);
    setSettings(settingsData);
    setStats(statsData);
    setAiUsage(aiUsageData);
    setActiveWordList(wordList);
    setLoading(false);
  };

  if (loading || !settings || !stats || !aiUsage) {
    return (
      <div className="page-container">
        <Spin />
      </div>
    );
  }

  return (
    <div className="page-container">
      <Row gutter={[16, 16]}>
        <Col xs={24} md={12}>
          <Card title="学习统计" bordered={false}>
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Statistic title="今日学习" value={stats.todayCount} />
              </Col>
              <Col span={12}>
                <Statistic title="累计学习" value={stats.totalCount} />
              </Col>
              <Col span={12}>
                <Statistic title="已掌握" value={stats.masteredCount} />
              </Col>
              <Col span={12}>
                <div>
                  <Text type="secondary">最近学习日期</Text>
                  <div style={{ marginTop: 4, fontWeight: 600 }}>{stats.lastStudyDate}</div>
                </div>
              </Col>
            </Row>
          </Card>
        </Col>

        <Col xs={24} md={12}>
          <Card title="当前配置" bordered={false}>
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Statistic title="启用状态" value={settings.enabled ? '已启用' : '已关闭'} />
              </Col>
              <Col span={12}>
                <Statistic title="替换密度" value={`${settings.density}%`} />
              </Col>
              <Col span={12}>
                <div>
                  <Text type="secondary">学习词库</Text>
                  <div style={{ marginTop: 4, fontWeight: 600 }}>
                    {activeWordList ? activeWordList.name : '未选择'}
                  </div>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {activeWordList ? `${activeWordList.words.length} 个单词` : '使用 AI 自动选词'}
                  </Text>
                </div>
              </Col>
              <Col span={12}>
                <div>
                  <Text type="secondary">AI 服务</Text>
                  <div style={{ marginTop: 4, fontWeight: 600 }}>
                    {settings.apiKey ? '已配置' : '未配置'}
                  </div>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {settings.apiProvider}
                  </Text>
                </div>
              </Col>
            </Row>
          </Card>
        </Col>

        <Col xs={24} md={12}>
          <Card title="AI 调用统计" bordered={false}>
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Statistic title="今日调用" value={aiUsage.todayCalls} />
              </Col>
              <Col span={12}>
                <Statistic title="累计调用" value={aiUsage.totalCalls} />
              </Col>
              <Col span={12}>
                <Statistic title="今日 Tokens" value={aiUsage.todayTokens} />
              </Col>
              <Col span={12}>
                <Statistic title="累计 Tokens" value={aiUsage.totalTokens} />
              </Col>
            </Row>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default DashboardPage;
