import Constants from 'expo-constants';
import * as Sentry from '@sentry/react-native';
import { Platform } from 'react-native';

const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
const sentryEnvironment = process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT;
const sentryTracesSampleRate = process.env.EXPO_PUBLIC_SENTRY_TRACES_SAMPLE_RATE;
const sentryDebug = process.env.EXPO_PUBLIC_SENTRY_DEBUG;
const apiUrl = process.env.EXPO_PUBLIC_API_URL;

const isDevelopment = typeof __DEV__ !== 'undefined' && __DEV__;
export const isSentryConfigured = Boolean(sentryDsn);

const readSampleRate = (value: string | undefined, fallback: number) => {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
    return fallback;
  }

  return parsed;
};

const expoConfig = Constants.expoConfig;
const easProjectId = expoConfig?.extra?.eas?.projectId;
const environment = sentryEnvironment ?? (isDevelopment ? 'development' : 'production');
const ANDROID_TRANSIENT_HTTP_ERROR_PATTERN = /^HTTP Client Error with status code: 50[234]$/;

Sentry.init({
  dsn: sentryDsn,
  enabled: isSentryConfigured,
  debug: sentryDebug === 'true' || (isDevelopment && sentryDebug !== 'false'),
  environment,
  tracesSampleRate: readSampleRate(sentryTracesSampleRate, isDevelopment ? 1 : 0.2),
  enableNative: true,
  enableNativeCrashHandling: true,
  enableAutoSessionTracking: true,
  enableAutoPerformanceTracing: true,
  enableAppStartTracking: true,
  enableNativeFramesTracking: true,
  enableStallTracking: true,
  enableCaptureFailedRequests: true,
  beforeSend(event) {
    if (
      Platform.OS === 'android' &&
      event.message &&
      ANDROID_TRANSIENT_HTTP_ERROR_PATTERN.test(event.message)
    ) {
      return null;
    }

    return event;
  },
  maxBreadcrumbs: 100,
  attachStacktrace: true,
  initialScope: {
    tags: {
      'app.slug': expoConfig?.slug ?? 'unknown',
      'app.version': expoConfig?.version ?? 'unknown',
      'app.ownership': Constants.appOwnership ?? 'unknown',
      'startup.api_url_configured': String(Boolean(apiUrl)),
    },
    contexts: {
      expo: {
        name: expoConfig?.name,
        slug: expoConfig?.slug,
        version: expoConfig?.version,
        owner: expoConfig?.owner,
        appOwnership: Constants.appOwnership,
        executionEnvironment: Constants.executionEnvironment,
        easProjectId,
      },
      startup: {
        apiUrlConfigured: Boolean(apiUrl),
        sentryDsnConfigured: isSentryConfigured,
      },
    },
  },
});

if (!isSentryConfigured && isDevelopment) {
  console.warn('Sentry is disabled: EXPO_PUBLIC_SENTRY_DSN is not set.');
}
