export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:11087/qiujing-service-rebuild'
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'

export const RESULT_CODE = {
    SUCCESS: 0,
    ERROR: 1,
    LOGIN_EXPIRED: 2
}
