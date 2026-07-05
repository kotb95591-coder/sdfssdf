const TELEGRAM_API = 'https://api.telegram.org'

// Токен бота теперь у каждого пользователя свой — хранится в его профиле,
// все функции принимают его параметром.

function botUrl(token: string, method: string) {
  if (!token) throw new Error('Токен Telegram-бота не задан')
  return `${TELEGRAM_API}/bot${token}/${method}`
}

export async function sendTelegramMessage(
  token: string,
  chatId: string,
  text: string,
) {
  const res = await fetch(botUrl(token, 'sendMessage'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text }),
  })
  const data = await res.json()
  if (!data.ok) throw new Error(`Telegram API error: ${JSON.stringify(data)}`)
  return data.result
}

export async function getTelegramFilePath(
  token: string,
  fileId: string,
): Promise<string> {
  const res = await fetch(botUrl(token, 'getFile'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file_id: fileId }),
  })
  const data = await res.json()
  if (!data.ok) throw new Error(`Telegram getFile error: ${JSON.stringify(data)}`)
  return data.result.file_path as string
}

export function telegramFileUrl(token: string, filePath: string) {
  return `${TELEGRAM_API}/file/bot${token}/${filePath}`
}

export async function setTelegramWebhook(
  token: string,
  webhookUrl: string,
  secret: string,
) {
  const res = await fetch(botUrl(token, 'setWebhook'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: webhookUrl,
      secret_token: secret,
      allowed_updates: ['message'],
    }),
  })
  const data = await res.json()
  if (!data.ok) throw new Error(`Telegram setWebhook error: ${JSON.stringify(data)}`)
  return data
}

export async function getTelegramBotInfo(token: string) {
  const res = await fetch(botUrl(token, 'getMe'))
  const data = await res.json()
  if (!data.ok) throw new Error('Токен бота не принят Telegram')
  return data.result as { id: number; username: string; first_name: string }
}
