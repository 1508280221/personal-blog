// 前后端分离：所有数据都通过 REST API 获取
const BASE = '/api';

async function req(path, options = {}) {
  const res = await fetch(BASE + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `请求失败 ${res.status}`);
  }
  return res.json();
}

export const api = {
  listPosts: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v != null)
    ).toString();
    return req(`/posts${qs ? '?' + qs : ''}`);
  },
  getPost: (id) => req(`/posts/${id}`),
  createPost: (data) => req('/posts', { method: 'POST', body: JSON.stringify(data) }),
  updatePost: (id, data) => req(`/posts/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deletePost: (id) => req(`/posts/${id}`, { method: 'DELETE' }),
  categories: () => req('/categories'),
  tags: () => req('/tags'),
  getSettings: () => req('/settings'),
  saveSettings: (data) => req('/settings', { method: 'PUT', body: JSON.stringify(data) }),
};
