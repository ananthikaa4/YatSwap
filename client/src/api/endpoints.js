/**
 * One function per REST endpoint. Pages call these instead of hard-coding
 * URLs, which keeps the API surface visible in a single file.
 */
import api from './client';

export const usersApi = {
  me: () => api.get('/users/me'),
  update: (body) => api.put('/users/me', body),
  remove: () => api.delete('/users/me'),
  publicProfile: (id) => api.get(`/users/${id}/public`),
};

export const journeysApi = {
  lookup: (pnr) => api.get(`/journeys/lookup/${pnr}`),
  list: (scope) => api.get('/journeys', { params: scope ? { scope } : {} }),
  get: (id) => api.get(`/journeys/${id}`),
  create: (body) => api.post('/journeys', body),
  update: (id, body) => api.put(`/journeys/${id}`, body),
  remove: (id) => api.delete(`/journeys/${id}`),
};

export const requestsApi = {
  list: (status) => api.get('/requests', { params: status ? { status } : {} }),
  get: (id) => api.get(`/requests/${id}`),
  create: (body) => api.post('/requests', body),
  update: (id, body) => api.put(`/requests/${id}`, body),
  cancel: (id) => api.put(`/requests/${id}`, { status: 'cancelled' }),
  remove: (id) => api.delete(`/requests/${id}`),
};

export const matchesApi = {
  /**
   * Run the matching engine for a request. Resolves to the match object, or
   * `null` (plus `message`) when no swap is possible yet.
   */
  find: async (requestId) => {
    const data = await api.post(`/matches/find/${requestId}`);
    return data?.participants ? { match: data, message: '' } : { match: null, message: data?.message };
  },
  list: (status) => api.get('/matches', { params: status ? { status } : {} }),
  get: (id) => api.get(`/matches/${id}`),
  accept: (id) => api.patch(`/matches/${id}/accept`),
  decline: (id) => api.patch(`/matches/${id}/decline`),
  complete: (id, code) => api.patch(`/matches/${id}/complete`, { code }),
  messages: (id, after) => api.get(`/matches/${id}/messages`, { params: after ? { after } : {} }),
  send: (id, text) => api.post(`/matches/${id}/messages`, { text }),
};

export const ratingsApi = {
  create: (body) => api.post('/ratings', body),
  forUser: (userId) => api.get(`/ratings/user/${userId}`),
  mine: () => api.get('/ratings/mine'),
  update: (id, body) => api.put(`/ratings/${id}`, body),
  remove: (id) => api.delete(`/ratings/${id}`),
};

matchesApi.translate = (matchId, messageId) => api.post(`/matches/${matchId}/messages/${messageId}/translate`);

export const botApi = {
  /** messages: [{ role: 'user'|'assistant', content }] - the server keeps the last 10. */
  chat: (messages) => api.post('/bot/chat', { messages }),
  usage: () => api.get('/bot/usage'),
};

export const groupsApi = {
  list: () => api.get('/groups'),
  get: (id) => api.get(`/groups/${id}`),
  create: (body) => api.post('/groups', body),
  regroup: (id) => api.post(`/groups/${id}/regroup`),
  remove: (id) => api.delete(`/groups/${id}`),
};

export const reportsApi = {
  create: (body) => api.post('/reports', body),
  mine: () => api.get('/reports/mine'),
};

export const healthApi = {
  get: () => api.get('/health'),
};
