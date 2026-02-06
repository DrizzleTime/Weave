import React from 'react';
import { Tag, Typography } from 'antd';
import { GithubOutlined, GlobalOutlined } from '@ant-design/icons';
import logo from '../../../assets/logo.svg';

const { Text, Paragraph } = Typography;

const AboutPage: React.FC = () => {
  const version = typeof chrome === 'undefined' ? '1.0.0' : chrome.runtime.getManifest().version;
  const githubUrl = 'https://github.com/DrizzleTime/Weave';
  const websiteUrl = 'https://github.com/DrizzleTime/Memoir';

  const contentStyle: React.CSSProperties = {
    background: '#ffffff',
    padding: 24,
    borderRadius: 8,
    border: '1px solid #e4e4e7',
  };

  return (
    <div className="page-container">
      <div style={contentStyle}>
        <div style={{ textAlign: 'center', padding: '48px 40px' }}>
          <div
            style={{
              width: 56,
              height: 56,
              margin: '0 auto 20px',
              borderRadius: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            <img src={logo} alt="Weave logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
          <Typography.Title level={3} style={{ marginBottom: 8, fontWeight: 600, color: '#18181b' }}>
            Weave
          </Typography.Title>
          <Tag
            style={{
              marginBottom: 20,
              fontSize: 12,
              padding: '2px 10px',
              background: '#f4f4f5',
              border: '1px solid #e4e4e7',
              color: '#52525b',
            }}
          >
            v{version}
          </Tag>
          <Paragraph
            style={{
              fontSize: 14,
              lineHeight: 1.7,
              maxWidth: 420,
              margin: '0 auto 28px',
              color: '#71717a',
            }}
          >
            AI 驱动的沉浸式英语学习插件
            <br />
            在浏览中文网页时智能替换词语为英文，帮助你潜移默化地学习英语
          </Paragraph>

          <div className="about-footer">
            <Text type="secondary" style={{ fontSize: 13 }}>
              Made with ❤️
            </Text>
            <a
              className="about-footer-link"
              href={githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Weave GitHub"
            >
              <GithubOutlined />
              <span>GitHub</span>
            </a>
            <a
              className="about-footer-link"
              href={websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Weave 官网"
            >
              <GlobalOutlined />
              <span>官网</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AboutPage;
