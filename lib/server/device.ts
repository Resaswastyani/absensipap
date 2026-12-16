import 'server-only'

export type DeviceInfo = {
  /** mobile | tablet | desktop | bot | unknown */
  type: string
  /** Mis. "Samsung SM-A525F", "iPhone", "PC Windows" */
  device: string
  /** Mis. "Android 14", "iOS 17.5", "Windows 11" */
  os: string
  /** Mis. "Chrome 131", "Safari 17", "Edge 131" */
  browser: string
}

const unq = (v: string | null | undefined) => (v ?? '').replace(/^"|"$/g, '').trim()

/** Merek dari kode model Android yang umum di Indonesia. */
function brandOf(model: string) {
  const m = model.toUpperCase()
  if (/^SM-|^GALAXY/.test(m)) return 'Samsung'
  if (/^CPH|^OPPO/.test(m)) return 'OPPO'
  if (/^RMX|^REALME/.test(m)) return 'realme'
  if (/^V\d{4}|^VIVO|^I\d{4}/.test(m)) return 'vivo'
  if (/^REDMI|^POCO|^M\d{4}|^2\d{3}[A-Z0-9]{4,}|^XIAOMI|^MI /.test(m)) return 'Xiaomi'
  if (/^INFINIX|^X6\d{2}/.test(m)) return 'Infinix'
  if (/^TECNO/.test(m)) return 'TECNO'
  if (/^PIXEL/.test(m)) return 'Google'
  if (/^ASUS|^ASUS_/.test(m)) return 'ASUS'
  if (/^NOKIA|^TA-/.test(m)) return 'Nokia'
  if (/^MOTO|^XT\d/.test(m)) return 'Motorola'
  if (/^LM-|^LG/.test(m)) return 'LG'
  if (/^HUAWEI|^[A-Z]{3}-L\d{2}/.test(m)) return 'Huawei'
  if (/^ONEPLUS|^[A-Z]{2}\d{4}$/.test(m)) return 'OnePlus'
  return ''
}

/**
 * Deteksi perangkat dari User-Agent + Client Hints (Sec-CH-UA-*).
 * Chrome modern menyembunyikan model HP di User-Agent; model asli dikirim lewat Sec-CH-UA-Model
 * setelah server meminta header itu (Accept-CH, diatur di next.config).
 * iPhone/iPad tidak pernah mengirim model spesifik — hanya "iPhone"/"iPad".
 */
export function detectDevice(h: Pick<Headers, 'get'>): DeviceInfo {
  const ua = h.get('user-agent') ?? ''
  const chModel = unq(h.get('sec-ch-ua-model'))
  const chPlatform = unq(h.get('sec-ch-ua-platform'))
  const chPlatformVer = unq(h.get('sec-ch-ua-platform-version'))
  const chMobile = h.get('sec-ch-ua-mobile')

  if (!ua) return { type: 'unknown', device: 'Tidak diketahui', os: '—', browser: '—' }
  if (/bot|crawler|spider|curl|wget|python-requests|node-fetch|headless/i.test(ua)) return { type: 'bot', device: 'Bot / skrip', os: '—', browser: ua.split(/[ /]/)[0].slice(0, 40) }

  // ---- OS
  let os = '', type = 'desktop', device = ''
  let m: RegExpMatchArray | null
  if ((m = ua.match(/Android\s([\d.]+)?/))) {
    const ver = chPlatformVer ? chPlatformVer.split('.')[0] : (m[1] ?? '').split('.')[0]
    os = `Android${ver ? ' ' + ver : ''}`
    type = /Mobile/.test(ua) || chMobile === '?1' ? 'mobile' : 'tablet'
    const uaModel = ua.match(/Android[^;)]*;\s*(?:[a-z]{2}-[a-z]{2};\s*)?([^;)]+?)(?:\sBuild\/[^;)]*)?[;)]/i)?.[1]?.trim()
    const model = chModel || (uaModel && uaModel !== 'K' && !/^wv$/i.test(uaModel) ? uaModel : '')
    device = model ? `${brandOf(model) ? brandOf(model) + ' ' : ''}${model}`.trim() : type === 'tablet' ? 'Tablet Android' : 'HP Android'
  } else if ((m = ua.match(/(iPhone|iPad|iPod).*?OS\s([\d_]+)/))) {
    os = `iOS ${m[2].replace(/_/g, '.').split('.').slice(0, 2).join('.')}`
    type = m[1] === 'iPad' ? 'tablet' : 'mobile'
    device = m[1]
  } else if (/Macintosh/.test(ua) && /Mobile\//.test(ua)) {
    os = 'iPadOS'; type = 'tablet'; device = 'iPad'
  } else if ((m = ua.match(/Windows NT ([\d.]+)/))) {
    const major = Number(chPlatformVer.split('.')[0] || 0)
    os = m[1] === '10.0' ? (chPlatform === 'Windows' && chPlatformVer ? (major >= 13 ? 'Windows 11' : 'Windows 10') : 'Windows 10/11') : m[1] === '6.3' ? 'Windows 8.1' : m[1] === '6.1' ? 'Windows 7' : `Windows NT ${m[1]}`
    device = 'PC Windows'
  } else if ((m = ua.match(/Mac OS X ([\d_]+)/))) {
    os = chPlatformVer ? `macOS ${chPlatformVer.split('.').slice(0, 2).join('.')}` : 'macOS'
    device = 'Mac'
  } else if (/CrOS/.test(ua)) {
    os = 'ChromeOS'; device = 'Chromebook'
  } else if (/Linux/.test(ua)) {
    os = 'Linux'; device = 'PC Linux'
  } else {
    os = chPlatform || 'Lainnya'; device = 'Perangkat lain'
  }

  // ---- Browser (urutan penting: Edge/Opera/Samsung memuat kata "Chrome")
  const b: [RegExp, string][] = [
    [/EdgA?\/([\d]+)/, 'Edge'], [/OPR\/([\d]+)/, 'Opera'], [/SamsungBrowser\/([\d]+)/, 'Samsung Internet'],
    [/MiuiBrowser\/([\d]+)/, 'Mi Browser'], [/UCBrowser\/([\d]+)/, 'UC Browser'], [/YaBrowser\/([\d]+)/, 'Yandex'],
    [/FBAN|FBAV\/([\d]+)/, 'Facebook (in-app)'], [/Instagram ([\d]+)/, 'Instagram (in-app)'], [/Line\/([\d]+)/, 'LINE (in-app)'],
    [/; wv\).*Chrome\/([\d]+)/, 'WebView Android'], [/CriOS\/([\d]+)/, 'Chrome'], [/FxiOS\/([\d]+)/, 'Firefox'],
    [/Firefox\/([\d]+)/, 'Firefox'], [/Chrome\/([\d]+)/, 'Chrome'], [/Version\/([\d]+).*Safari/, 'Safari'],
  ]
  let browser = 'Lainnya'
  for (const [re, name] of b) { const x = ua.match(re); if (x) { browser = x[1] ? `${name} ${x[1]}` : name; break } }

  return { type, device: device.slice(0, 120), os: os.slice(0, 60), browser: browser.slice(0, 60) }
}
