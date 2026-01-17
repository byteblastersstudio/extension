import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import CopyWebpackPlugin from 'copy-webpack-plugin';
import TsconfigPathsPlugin from 'tsconfig-paths-webpack-plugin';
import Dotenv from 'dotenv-webpack';
import webpack from 'webpack';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
const env = dotenv.config({ path: path.resolve(__dirname, '../.env') }).parsed || {};

export default {
  mode: 'production', // or 'development'
  entry: {
    // Core extension files
    background: path.resolve(__dirname, 'src/core/background.ts'),
    content: path.resolve(__dirname, 'src/core/content.ts'),
    sidepanel: path.resolve(__dirname, 'src/sidepanel/sidepanel.ts'),

    // Auth features
    authService: path.resolve(__dirname, 'src/features/auth/authService.ts'),
    loginTracker: path.resolve(__dirname, 'src/features/auth/loginTracker.ts'),
    
    // Chat features
    chatService: path.resolve(__dirname, 'src/features/chat/chatService.ts'),
    llmHandler: path.resolve(__dirname, 'src/features/chat/llmHandler.ts'),
    
    // Data collection features
    serviceInterface: path.resolve(__dirname, 'src/features/data-collection/serviceInterface.ts'),
    serviceRegistry: path.resolve(__dirname, 'src/features/data-collection/serviceRegistry.ts'),
    dataCollector: path.resolve(__dirname, 'src/features/data-collection/dataCollector.ts'),
    datadogHandler: path.resolve(__dirname, 'src/features/data-collection/handlers/datadogHandler.ts'),
    jiraHandler: path.resolve(__dirname, 'src/features/data-collection/handlers/jiraHandler.ts'),
    
    // Integration features
    datadog: path.resolve(__dirname, 'src/features/integrations/datadog.ts'),
    pagerduty: path.resolve(__dirname, 'src/features/integrations/pagerduty.ts'),
    aws: path.resolve(__dirname, 'src/features/integrations/aws.ts'),
    jira: path.resolve(__dirname, 'src/features/integrations/jira.ts'),
    
    // Monitoring features
    threadMonitor: path.resolve(__dirname, 'src/features/monitoring/threadMonitor.ts'),
    historyService: path.resolve(__dirname, 'src/features/monitoring/history-service.ts'),
    serviceUsageTracker: path.resolve(__dirname, 'src/features/monitoring/service-usage-tracker.ts'),
    
    // Feedback features
    feedbackHelper: path.resolve(__dirname, 'src/features/feedback/feedbackHelper.ts'),
    feedbackSubmitter: path.resolve(__dirname, 'src/features/feedback/feedbackSubmitter.ts'),
    
    // Shared services
    apiClient: path.resolve(__dirname, 'src/shared/services/apiClient.ts'),
    logger: path.resolve(__dirname, 'src/shared/utils/logger.ts'),
    services: path.resolve(__dirname, 'src/shared/config/services.ts'),
    
    // Workers
    incidentfetcher: path.resolve(__dirname, 'src/workers/incidentFetcher.ts'),
    logfetcher: path.resolve(__dirname, 'src/workers/logFetcher.ts'),
    resolvedIncidentfetcher: path.resolve(__dirname, 'src/workers/resolvedIncidentFetcher.ts'),
  },
  output: {
    filename: '[name].bundle.js',
    path: path.resolve(__dirname, '../dist/backend'),
    clean: true,
  },
  resolve: {
    extensions: ['.ts', '.js'],
    extensionAlias: {
      '.js': ['.js', '.ts'],
    },
    plugins: [new TsconfigPathsPlugin()],
  },
  module: {
    rules: [
      {
        test: /\.ts$/,
        use: {
          loader: 'ts-loader',
          options: {
            configFile: path.resolve(__dirname, 'tsconfig.json'),
          },
        },
        exclude: /node_modules/,
      },
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader'],
      },
    ],
  },
  devtool: 'source-map',
  stats: 'errors-only',
  plugins: [
    new webpack.DefinePlugin({
      'ENABLE_LOGGING': JSON.stringify(env.ENABLE_LOGGING === 'true'),
      'LOG_LEVEL': JSON.stringify(env.LOG_LEVEL || 'debug'),
      'NODE_ENV': JSON.stringify(env.NODE_ENV || 'development'),
    }),
    new Dotenv({
      path: path.resolve(__dirname, '../.env'),
      systemvars: true,
      defaults: false,
    }),
    new CopyWebpackPlugin({
      patterns: [
        {
          from: path.resolve(__dirname, 'public/manifest.json'),
          to: path.resolve(__dirname, '../dist'),
        },
        {
          from: path.resolve(__dirname, 'public/icons'),
          to: path.resolve(__dirname, '../dist/icons'),
        },
        {
          from: path.resolve(__dirname, 'public/sidepanel.html'),
          to: path.resolve(__dirname, '../dist/sidepanel.html'),
        },
        {
          from: path.resolve(__dirname, 'test/pages/cleanTestPage.html'),
          to: path.resolve(__dirname, '../dist/backend/test/cleanTestPage.html'),
        },
        {
          from: path.resolve(__dirname, 'test/pages/testPage.js'),
          to: path.resolve(__dirname, '../dist/backend/test/testPage.js'),
        },
        {
          from: path.resolve(__dirname, 'test/chatbot-test.html'),
          to: path.resolve(__dirname, '../dist/backend/test/chatbot-test.html'),
        },
        {
          from: path.resolve(__dirname, 'test/chatbot-test.js'),
          to: path.resolve(__dirname, '../dist/backend/test/chatbot-test.js'),
        }
      ],
    }),
  ],
};