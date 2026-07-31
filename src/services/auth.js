import {clearToken, setLoginSession} from './request'
import {USE_MOCK} from '../config'
import {request} from './request'

const delay = result => new Promise(resolve => setTimeout(() => resolve(result), 260))

let currentCaptcha = ''

const makeCode = () => {
    const source = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    return Array.from({length: 4}, () => source[Math.floor(Math.random() * source.length)]).join('')
}

const makeCaptchaSvg = code => {
    const lines = Array.from({length: 8}, (_, index) => {
        const x1 = 8 + index * 17
        const y1 = 12 + (index % 3) * 18
        const x2 = 38 + index * 15
        const y2 = 56 - (index % 4) * 11
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="rgba(22,131,165,.24)" stroke-width="2"/>`
    }).join('')

    const chars = code.split('').map((char, index) => {
        const rotate = [-10, 7, -4, 9][index]
        return `<text x="${27 + index * 30}" y="${43 + (index % 2) * 4}" transform="rotate(${rotate} ${27 + index * 30} 40)">${char}</text>`
    }).join('')

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="156" height="64" viewBox="0 0 156 64">
    <rect width="156" height="64" rx="6" fill="#eef7f9"/>
    ${lines}
    <g fill="#172d36" font-family="Arial, sans-serif" font-size="28" font-weight="800" letter-spacing="3">${chars}</g>
    <circle cx="136" cy="18" r="4" fill="#1683a5" opacity=".6"/>
    <circle cx="19" cy="50" r="3" fill="#1683a5" opacity=".4"/>
  </svg>`

    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`
}

export const getLoginCaptcha = () => {
    if (!USE_MOCK) {
        return request('/portal/generateCaptcha').then(result => {
            if (!result?.verifyKey || !result?.captcha) {
                throw new Error('验证码接口返回数据不完整')
            }

            return {
                verifyKey: result.verifyKey,
                captcha: result.captcha,
                answer: ''
            }
        })
    }

    currentCaptcha = makeCode()
    return delay({
        verifyKey: `mock-${Date.now()}`,
        captcha: makeCaptchaSvg(currentCaptcha),
        answer: currentCaptcha
    })
}

export const login = form => {
    if (!USE_MOCK) {
        const payload = {
            userCode: form.userCode,
            password: form.password,
            verifyKey: form.verifyKey,
            verifyCode: form.verifyCode
        }

        return request('/portal/login', {
            method: 'POST',
            body: JSON.stringify(payload)
        }).then(result => {
            if (!result?.token || !result?.userName) {
                throw new Error('登录接口返回数据不完整')
            }
            setLoginSession(result.token, result.userName)
            return result
        })
    }

    const userCode = String(form.userCode || '').trim()
    const password = String(form.password || '').trim()
    const verifyCode = String(form.verifyCode || '').trim().toUpperCase()

    if (!userCode || !password) {
        return Promise.reject(new Error('请输入账号和密码'))
    }
    if (!verifyCode) {
        return Promise.reject(new Error('请输入验证码'))
    }
    if (verifyCode !== currentCaptcha) {
        return Promise.reject(new Error('验证码不正确，请重新输入'))
    }

    return delay({
        token: `mock-token-${Date.now()}`,
        userName: userCode
    }).then(result => {
        setLoginSession(result.token, result.userName)
        return result
    })
}

export const logout = () => {
    if (!USE_MOCK) {
        return request('/portal/logout', {
            method: 'POST'
        }).finally(clearToken)
    }

    clearToken()
    return delay('退出成功')
}
