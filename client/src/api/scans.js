import client from './client'

// Every backend success response is { success: true, data }: return just `data`.
const unwrap = (response) => response.data.data

export const createScan = (payload) => client.post('/scans', payload).then(unwrap)

export const getScan = (id) => client.get(`/scans/${id}`).then(unwrap)

export const compareScans = (a, b) =>
  client.get('/scans/compare', { params: { a, b } }).then(unwrap)

export const getProjects = () => client.get('/projects').then(unwrap)

export const getProjectScans = (id) => client.get(`/projects/${id}/scans`).then(unwrap)

export const deleteProject = (id) => client.delete(`/projects/${id}`).then(unwrap)
