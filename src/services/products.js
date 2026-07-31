import {USE_MOCK} from '../config'
import {request} from './request'

const delay = result => new Promise(resolve => setTimeout(() => resolve(result), 180))

let products = [
    {
        id: 1,
        productCode: 'QJ-FM-001',
        productName: '黄铜角阀',
        categoryName: '阀门系列',
        specification: 'DN15',
        unit: '只',
        unitPrice: 18.8,
        sortOrder: 10,
        status: 1,
        previewImageUrl: ''
    },
    {
        id: 2,
        productCode: 'QJ-GJ-018',
        productName: '不锈钢软管',
        categoryName: '管件系列',
        specification: '600mm',
        unit: '根',
        unitPrice: 12.5,
        sortOrder: 20,
        status: 1,
        previewImageUrl: ''
    },
    {
        id: 3,
        productCode: 'QJ-PT-026',
        productName: '快开水嘴',
        categoryName: '水嘴系列',
        specification: '4分',
        unit: '只',
        unitPrice: 23,
        sortOrder: 30,
        status: 0,
        previewImageUrl: ''
    }
]

export const listProducts = query => {
    if (!USE_MOCK) {
        const params = new URLSearchParams()
        if (query.keyword) {
            params.set('keyword', query.keyword)
        }
        if (query.status !== '' && query.status !== null && query.status !== undefined) {
            params.set('status', query.status)
        }
        return request(`/admin/products?${params.toString()}`)
    }

    const keyword = String(query.keyword || '').trim().toLowerCase()
    const status = query.status
    const records = products.filter(item => {
        const hitKeyword = !keyword
            || item.productCode.toLowerCase().includes(keyword)
            || item.productName.toLowerCase().includes(keyword)
            || item.categoryName.toLowerCase().includes(keyword)
        const hitStatus = status === '' || status === null || status === undefined || Number(status) === item.status
        return hitKeyword && hitStatus
    })

    return delay(records.map(item => ({...item})))
}

export const saveProduct = product => {
    if (!USE_MOCK) {
        return request('/admin/products', {
            method: 'POST',
            body: JSON.stringify(product)
        })
    }

    const payload = {
        ...product,
        unitPrice: Number(product.unitPrice || 0),
        sortOrder: Number(product.sortOrder || 0),
        status: Number(product.status)
    }

    if (payload.id) {
        products = products.map(item => item.id === payload.id ? {...item, ...payload} : item)
        return delay({...payload})
    }

    const created = {
        ...payload,
        id: Date.now()
    }
    products = [created, ...products]
    return delay({...created})
}

export const removeProduct = id => {
    if (!USE_MOCK) {
        return request(`/admin/products/${id}`, {
            method: 'DELETE'
        })
    }

    products = products.filter(item => item.id !== id)
    return delay(true)
}
