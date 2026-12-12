export const extractApiError = (error, fallbackMessage = 'Something went wrong. Please try again.') => {
  const apiError = error?.response?.data?.error;
  if (apiError) {
    return {
      code: apiError.code || 'API_ERROR',
      message: apiError.message || fallbackMessage,
      details: Array.isArray(apiError.details) ? apiError.details : [],
    };
  }

  if (error?.message === 'Network Error') {
    return {
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the MarketPulse server. Verify the backend is running.',
      details: [],
    };
  }

  return {
    code: 'UNKNOWN_ERROR',
    message: error?.message || fallbackMessage,
    details: [],
  };
};
