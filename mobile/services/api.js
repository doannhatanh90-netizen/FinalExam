export const BASE_URL = 'https://siteprogress-nhatanh.onrender.com/api'

export async function api(path, token, method = 'GET', body) {
  const url = BASE_URL + '/' + path.replace(/^\/+/, '')
  let response
  try {
    response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? {Authorization: 'Bearer ' + token} : {})
      },
      body: body === undefined ? undefined : JSON.stringify(body)
    })
  } catch {
    throw Error('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.')
  }
  const content = await response.text()
  let data
  try { data = content ? JSON.parse(content) : null }
  catch { throw Error('Máy chủ đang bận. Vui lòng thử lại sau.') }
  if (!response.ok) {
    const error = Error(data?.message || 'Yêu cầu thất bại (' + response.status + ')')
    error.status = response.status
    throw error
  }
  return data
}
