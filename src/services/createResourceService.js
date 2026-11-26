import api from './api.js'

export function createResourceService(resource) {
  return {
    list: (params = {}) => api.get(`/${resource}`, { params }).then(({ data }) => data),
    get: (id) => api.get(`/${resource}/${id}`).then(({ data }) => data),
    create: (payload) => api.post(`/${resource}`, payload).then(({ data }) => data),
    update: (id, payload) => api.patch(`/${resource}/${id}`, payload).then(({ data }) => data),
    remove: (id) => api.delete(`/${resource}/${id}`).then(({ data }) => data),
  }
}
