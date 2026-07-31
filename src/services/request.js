import {API_BASE_URL, RESULT_CODE} from '../config'

const TOKEN_KEY = 'qiujing-admin-token'
const USER_NAME_KEY = 'qiujing-admin-user-name'
const DEFAULT_ERROR_MESSAGE = '请求失败，请稍后重试'

let loginExpiredHandler = null
let requestErrorHandler = null
let loginExpiredNotified = false

export const setLoginExpiredHandler = handler => {
    loginExpiredHandler = handler
}

export const setRequestErrorHandler = handler => {
    requestErrorHandler = handler
}

export const getToken = () => localStorage.getItem(TOKEN_KEY)

export const getLoginUserName = () => localStorage.getItem(USER_NAME_KEY)

export const setLoginSession = (token, userName) => {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(USER_NAME_KEY, userName)
    loginExpiredNotified = false
}

export const clearToken = () => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_NAME_KEY)
}

const buildUrl = path => `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`

const getErrorMessage = (payload, fallback = DEFAULT_ERROR_MESSAGE) => {
    return payload?.description || fallback
}

const notifyRequestError = message => {
    if (requestErrorHandler) {
        try {
            requestErrorHandler(message)
        } catch {
            // 提示组件异常不应覆盖原始请求错误
        }
    }
}

const createRequestError = (message, result = null) => {
    const error = new Error(message)
    error.name = 'RequestError'
    error.result = result
    error.notified = true
    return error
}

const parsePayload = async response => {
    const text = await response.text()
    if (!text) {
        return null
    }

    try {
        return JSON.parse(text)
    } catch {
        return null
    }
}

export const request = async (path, options = {}) => {
    const {
        silent = false,
        headers: optionHeaders,
        ...fetchOptions
    } = options
    const headers = {
        ...(optionHeaders || {})
    }
    const hasBody = fetchOptions.body !== undefined && fetchOptions.body !== null
    const isFormData = typeof FormData !== 'undefined' && fetchOptions.body instanceof FormData
    if (hasBody && !isFormData && !Object.keys(headers).some(key => key.toLowerCase() === 'content-type')) {
        headers['Content-Type'] = 'application/json'
    }

    const token = getToken()
    if (token) {
        headers.Token = token
    }

    let response
    try {
        response = await fetch(buildUrl(path), {
            ...fetchOptions,
            headers
        })
    } catch {
        const message = '网络连接失败，请检查后端服务是否启动'
        if (!silent) {
            notifyRequestError(message)
        }
        throw createRequestError(message)
    }

    const payload = await parsePayload(response)
    if (!response.ok) {
        const message = getErrorMessage(payload, `请求失败（HTTP ${response.status}）`)
        if (!silent) {
            notifyRequestError(message)
        }
        throw createRequestError(message)
    }

    if (!payload || typeof payload !== 'object' || payload.result === undefined || payload.result === null) {
        const message = '接口响应格式不正确'
        if (!silent) {
            notifyRequestError(message)
        }
        throw createRequestError(message)
    }

    const result = Number(payload.result)

    if (result === RESULT_CODE.SUCCESS) {
        return payload.data
    }

    const message = payload.description

    if (result === RESULT_CODE.LOGIN_EXPIRED) {
        clearToken()
        if (!loginExpiredNotified) {
            loginExpiredNotified = true
            if (loginExpiredHandler) {
                Promise.resolve()
                    .then(() => loginExpiredHandler(message))
                    .catch(() => {

                    })
            }
        }
        throw createRequestError(message, result)
    }

    if (!silent) {
        notifyRequestError(message)
    }
    throw createRequestError(message, result)
}
