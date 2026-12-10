import axios from 'axios';

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) {
    return fallback;
  }

  if (!error.response) {
    return 'Unable to reach Yumnest. Check your connection and try again.';
  }

  const data: unknown = error.response.data;
  if (typeof data !== 'object' || data === null || !('message' in data)) {
    return fallback;
  }

  const message = data.message;
  if (typeof message === 'string') {
    return message;
  }
  if (Array.isArray(message)) {
    const messages = message.filter(
      (item): item is string => typeof item === 'string',
    );
    if (messages.length > 0) {
      return messages.join(' ');
    }
  }

  return fallback;
}
