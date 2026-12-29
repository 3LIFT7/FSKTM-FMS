const isApiRequest = (url) => url.startsWith('/api') || url.includes('/api/');

export function installApiFetchInterceptor(browserWindow = window) {
  const originalFetch = browserWindow.fetch;

  browserWindow.fetch = async function (resource, init = {}) {
    const url = typeof resource === 'string' ? resource : resource?.url || '';

    if (isApiRequest(url)) {
      const token = browserWindow.localStorage.getItem('fsktm_auth_token');
      const headers = new Headers(init.headers || {});
      if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      init = {
        ...init,
        headers,
        credentials: init.credentials || 'include',
      };
    }

    const response = await originalFetch.call(this, resource, init);

    if (
      response.status === 401 &&
      isApiRequest(url) &&
      !url.includes('/api/auth/login') &&
      !url.includes('/api/auth/google')
    ) {
      browserWindow.localStorage.removeItem('fsktm_auth_token');
      browserWindow.localStorage.removeItem('fsktm_user');
      browserWindow.dispatchEvent(new browserWindow.CustomEvent('fsktm-auth-expired'));
    }

    return response;
  };
}
