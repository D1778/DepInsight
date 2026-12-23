import client from './client'

// Every backend success response is { success: true, data }: return just `data`.
const unwrap = (response) => response.data.data

// Both return { token, user: { id, name, email } }.
export const register = (payload) => client.post('/auth/register', payload).then(unwrap)

export const login = (payload) => client.post('/auth/login', payload).then(unwrap)

// Returns { user }.
export const getMe = () => client.get('/auth/me').then(unwrap)
