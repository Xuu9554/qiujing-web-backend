<script setup>
    import {computed, onMounted, reactive, ref} from 'vue'
    import {
        Bell,
        Box,
        DataAnalysis,
        Finished,
        Goods,
        Lock,
        Management,
        Plus,
        Refresh,
        Search,
        Setting,
        SwitchButton,
        User
    } from '@element-plus/icons-vue'
    import {ElMessage, ElMessageBox} from 'element-plus'
    import {getLoginCaptcha, login, logout} from './services/auth'
    import {listProducts, removeProduct, saveProduct} from './services/products'
    import {
        getLoginUserName,
        getToken,
        setLoginExpiredHandler,
        setRequestErrorHandler
    } from './services/request'

    const isAuthed = ref(Boolean(getToken()))
    const activeMenu = ref('products')
    const user = ref({name: getLoginUserName() || ''})
    const loginLoading = ref(false)
    const pageLoading = ref(false)
    const editorVisible = ref(false)
    const productFormRef = ref(null)

    const captcha = reactive({
        verifyKey: '',
        image: '',
        answer: ''
    })

    const loginForm = reactive({
        userCode: '',
        password: '',
        verifyCode: ''
    })

    const query = reactive({
        keyword: '',
        status: ''
    })

    const products = ref([])

    const editing = reactive({
        id: null,
        productCode: '',
        productName: '',
        categoryName: '',
        specification: '',
        unit: '',
        unitPrice: '',
        sortOrder: 0,
        status: 1,
        previewImageUrl: ''
    })

    const topModules = ['控制中心', '运维中心', '日常处理中心', '运营中心', '财务中心', '数据中心']

    const menuSections = [
        {
            key: 'overview',
            label: '概览中心',
            icon: DataAnalysis,
            children: [{key: 'dashboard', label: '工作台'}]
        },
        {
            key: 'product',
            label: '产品管理',
            icon: Goods,
            children: [
                {key: 'products', label: '产品信息维护'},
                {key: 'categories', label: '产品分类维护'}
            ]
        },
        {
            key: 'system',
            label: '系统管理',
            icon: Setting,
            children: [{key: 'settings', label: '系统设置'}]
        }
    ]

    const pageTabs = [
        {key: 'welcome', label: '欢迎', target: 'dashboard'},
        {key: 'products', label: '产品信息维护', target: 'products'},
        {key: 'categories', label: '产品分类维护', target: 'categories'}
    ]

    const productRules = {
        productCode: [{required: true, message: '请输入产品编号', trigger: 'blur'}],
        productName: [{required: true, message: '请输入产品名称', trigger: 'blur'}],
        categoryName: [{required: true, message: '请输入产品类别', trigger: 'blur'}]
    }

    const enabledCount = computed(() => products.value.filter(item => item.status === 1).length)
    const disabledCount = computed(() => products.value.filter(item => item.status === 0).length)
    const flatMenuItems = computed(() => menuSections.flatMap(section => section.children))
    const pageTitle = computed(() => flatMenuItems.value.find(item => item.key === activeMenu.value)?.label || '后台管理')
    const activeTabKey = computed(() => activeMenu.value === 'dashboard' ? 'welcome' : activeMenu.value)

    const loadCaptcha = async () => {
        try {
            const result = await getLoginCaptcha()
            captcha.verifyKey = result.verifyKey
            captcha.image = result.captcha
            captcha.answer = result.answer
            loginForm.verifyCode = ''
        } catch (error) {
            captcha.verifyKey = ''
            captcha.image = ''
            captcha.answer = ''
            if (!error?.notified) {
                ElMessage.error(error?.message || '验证码加载失败')
            }
        }
    }

    const handleLogin = async () => {
        loginLoading.value = true
        try {
            const result = await login({...loginForm, verifyKey: captcha.verifyKey})
            user.value = {
                name: result.userName
            }
            loginForm.password = ''
            loginForm.verifyCode = ''
            isAuthed.value = true
            activeMenu.value = 'products'
            ElMessage.success('登录成功')
            await loadProducts()
        } catch (error) {
            if (!error?.notified) {
                ElMessage.error(error?.message || '登录失败')
            }
            if (error?.result !== 2) {
                await loadCaptcha()
            }
        } finally {
            loginLoading.value = false
        }
    }

    const handleLogout = async () => {
        let message = ''
        try {
            message = await logout()
        } catch {
            // 请求层已经显示后端返回的错误信息，本地仍然退出
        }
        isAuthed.value = false
        loginForm.password = ''
        if (message) {
            ElMessage.success(message)
        }
        await loadCaptcha()
    }

    const loadProducts = async () => {
        pageLoading.value = true
        try {
            products.value = await listProducts(query)
        } catch {
            products.value = []
        } finally {
            pageLoading.value = false
        }
    }

    const resetQuery = async () => {
        Object.assign(query, {
            keyword: '',
            status: ''
        })
        await loadProducts()
    }

    const resetEditor = () => {
        Object.assign(editing, {
            id: null,
            productCode: '',
            productName: '',
            categoryName: '',
            specification: '',
            unit: '',
            unitPrice: '',
            sortOrder: 0,
            status: 1,
            previewImageUrl: ''
        })
    }

    const openCreate = () => {
        resetEditor()
        editorVisible.value = true
    }

    const openEdit = product => {
        Object.assign(editing, product)
        editorVisible.value = true
    }

    const handleSaveProduct = async () => {
        if (!productFormRef.value) {
            return
        }

        try {
            await productFormRef.value.validate()
            await saveProduct({...editing})
            editorVisible.value = false
            ElMessage.success(editing.id ? '产品信息已更新' : '产品信息已新增')
            await loadProducts()
        } catch (error) {
            if (error instanceof Error && !error?.notified) {
                ElMessage.error(error.message || '保存失败')
            }
        }
    }

    const handleRemoveProduct = async product => {
        try {
            await ElMessageBox.confirm(`确定删除「${product.productName}」吗？`, '删除确认', {
                type: 'warning',
                confirmButtonText: '删除',
                cancelButtonText: '取消'
            })
            await removeProduct(product.id)
            ElMessage.success('产品已删除')
            await loadProducts()
        } catch (error) {
            if (error !== 'cancel' && error !== 'close' && !error?.notified) {
                ElMessage.error(error?.message || '删除失败')
            }
        }
    }

    const switchMenu = key => {
        activeMenu.value = key
    }

    const closeEditor = () => {
        editorVisible.value = false
    }

    setRequestErrorHandler(message => {
        ElMessage.error(message)
    })

    setLoginExpiredHandler(async message => {
        ElMessage.warning(message)
        isAuthed.value = false
        await loadCaptcha()
    })

    onMounted(async () => {
        if (isAuthed.value) {
            await loadProducts()
        } else {
            await loadCaptcha()
        }
    })
</script>

<template>
    <main v-if="!isAuthed" class="login-page">
        <section class="login-panel">
            <div class="login-left">
                <div class="login-brand">
                    <span class="brand-mark">求</span>
                    <div>
                        <b>求精后台管理系统</b>
                        <small>QIUJING ADMIN CONSOLE</small>
                    </div>
                </div>
                <div class="login-copy">
                    <el-tag effect="plain" type="primary">本机部署 · 内部维护</el-tag>
                    <h1>产品资料与官网展示数据维护</h1>
                    <p>后台接口完成后，前端请求会统一走 127.0.0.1:11087/qiujing-service-rebuild。</p>
                </div>
            </div>

            <el-card class="login-card" shadow="never">
                <template #header>
                    <div class="card-header">
                        <span>账号登录</span>
                        <el-button :icon="Refresh" link type="primary" @click="loadCaptcha">刷新验证码</el-button>
                    </div>
                </template>
                <el-form label-position="top" :model="loginForm" @submit.prevent>
                    <el-form-item label="账号">
                        <el-input v-model.trim="loginForm.userCode" :prefix-icon="User" autocomplete="username"
                                  placeholder="请输入账号"/>
                    </el-form-item>
                    <el-form-item label="密码">
                        <el-input
                                v-model="loginForm.password"
                                :prefix-icon="Lock"
                                autocomplete="current-password"
                                placeholder="请输入密码"
                                show-password
                                type="password"
                                @keyup.enter="handleLogin"
                        />
                    </el-form-item>
                    <el-form-item label="验证码">
                        <div class="captcha-line">
                            <el-input
                                    v-model.trim="loginForm.verifyCode"
                                    maxlength="4"
                                    placeholder="请输入验证码"
                                    @keyup.enter="handleLogin"
                            />
                            <button class="captcha-image" type="button" title="点击刷新验证码" @click="loadCaptcha">
                                <img :src="captcha.image" alt="验证码"/>
                            </button>
                        </div>
                    </el-form-item>
                    <el-alert
                            v-if="captcha.answer"
                            :closable="false"
                            class="mock-alert"
                            show-icon
                            type="info"
                            :title="`前端 Mock 验证码：${captcha.answer || '----'}`"
                    />
                    <el-button class="login-button" :loading="loginLoading" type="primary" @click="handleLogin">
                        登录并进入后台
                    </el-button>
                </el-form>
            </el-card>
        </section>
    </main>

    <el-container v-else class="admin-shell">
        <el-header class="platform-header" height="64px">
            <div class="platform-brand">
                <span class="brand-mark">求</span>
                <strong>求精后台综合管理平台</strong>
            </div>
            <nav class="module-nav" aria-label="顶部模块">
                <button v-for="module in topModules" :key="module" :class="{ active: module === '运营中心' }" type="button">
                    {{ module }}
                </button>
            </nav>
            <div class="header-actions">
                <el-button :icon="Bell" text/>
                <span class="avatar">{{ user.name.slice(0, 1).toUpperCase() }}</span>
                <span>{{ user.name }}</span>
                <el-button :icon="SwitchButton" text @click="handleLogout">退出</el-button>
            </div>
        </el-header>

        <div class="page-tabs">
            <button
                    v-for="tab in pageTabs"
                    :key="tab.key"
                    :class="{ active: activeTabKey === tab.key }"
                    type="button"
                    @click="switchMenu(tab.target)"
            >
                {{ tab.label }}
            </button>
        </div>

        <el-container class="main-layout">
            <el-aside class="sidebar" width="242px">
                <el-menu
                        :default-active="activeMenu"
                        active-text-color="#409eff"
                        background-color="#f7f8fa"
                        class="side-menu"
                        text-color="#1f2d3d"
                        @select="switchMenu"
                >
                    <el-sub-menu v-for="section in menuSections" :key="section.key" :index="section.key">
                        <template #title>
                            <el-icon>
                                <component :is="section.icon"/>
                            </el-icon>
                            <span>{{ section.label }}</span>
                        </template>
                        <el-menu-item v-for="item in section.children" :key="item.key" :index="item.key">
                            {{ item.label }}
                        </el-menu-item>
                    </el-sub-menu>
                </el-menu>
            </el-aside>

            <el-main class="workspace">
                <section v-if="activeMenu === 'dashboard'">
                    <el-card class="content-card" shadow="never">
                        <template #header>
                            <div class="section-head">
                                <div>
                                    <span>WELCOME</span>
                                    <h2>工作台</h2>
                                </div>
                            </div>
                        </template>
                        <el-row :gutter="18">
                            <el-col :span="8">
                                <el-card class="metric-card" shadow="never">
                                    <el-icon>
                                        <Box/>
                                    </el-icon>
                                    <span>产品总数</span>
                                    <b>{{ products.length }}</b>
                                </el-card>
                            </el-col>
                            <el-col :span="8">
                                <el-card class="metric-card" shadow="never">
                                    <el-icon>
                                        <Finished/>
                                    </el-icon>
                                    <span>上架产品</span>
                                    <b>{{ enabledCount }}</b>
                                </el-card>
                            </el-col>
                            <el-col :span="8">
                                <el-card class="metric-card" shadow="never">
                                    <el-icon>
                                        <Management/>
                                    </el-icon>
                                    <span>下架产品</span>
                                    <b>{{ disabledCount }}</b>
                                </el-card>
                            </el-col>
                        </el-row>
                    </el-card>
                </section>

                <section v-if="activeMenu === 'products'">
                    <el-card class="content-card" shadow="never">
                        <template #header>
                            <div class="section-head compact">
                                <div>
                                    <span>PRODUCT MAINTENANCE</span>
                                    <h2>产品信息维护</h2>
                                </div>
                                <el-button type="primary" @click="openCreate">
                                    <el-icon>
                                        <Plus/>
                                    </el-icon>
                                    <span>新建产品</span>
                                </el-button>
                            </div>
                        </template>

                        <el-form class="query-form" inline :model="query" @submit.prevent>
                            <el-form-item label="关键词">
                                <el-input
                                        v-model.trim="query.keyword"
                                        clearable
                                        placeholder="编号 / 名称 / 类别"
                                        :prefix-icon="Search"
                                        @keyup.enter="loadProducts"
                                />
                            </el-form-item>
                            <el-form-item label="状态">
                                <el-select v-model="query.status" placeholder="全部" clearable>
                                    <el-option label="全部" value=""/>
                                    <el-option label="上架" value="1"/>
                                    <el-option label="下架" value="0"/>
                                </el-select>
                            </el-form-item>
                            <el-form-item>
                                <el-button type="primary" @click="loadProducts">查询</el-button>
                                <el-button @click="resetQuery">重置</el-button>
                            </el-form-item>
                        </el-form>

                        <el-table v-loading="pageLoading" :data="products" border highlight-current-row>
                            <el-table-column prop="productCode" label="产品编号" min-width="130"/>
                            <el-table-column prop="productName" label="产品名称" min-width="170">
                                <template #default="{ row }">
                                    <div class="name-cell">
                                        <b>{{ row.productName }}</b>
                                        <small v-if="row.previewImageUrl">{{ row.previewImageUrl }}</small>
                                    </div>
                                </template>
                            </el-table-column>
                            <el-table-column prop="categoryName" label="类别" min-width="130"/>
                            <el-table-column prop="specification" label="规格" min-width="110"/>
                            <el-table-column prop="unit" label="单位" width="90"/>
                            <el-table-column label="单价" width="110">
                                <template #default="{ row }">¥ {{ row.unitPrice.toFixed(2) }}</template>
                            </el-table-column>
                            <el-table-column prop="sortOrder" label="排序" width="90"/>
                            <el-table-column label="状态" width="100">
                                <template #default="{ row }">
                                    <el-tag :type="row.status === 1 ? 'success' : 'info'" effect="plain">
                                        {{ row.status === 1 ? '上架' : '下架' }}
                                    </el-tag>
                                </template>
                            </el-table-column>
                            <el-table-column label="操作" width="160" fixed="right">
                                <template #default="{ row }">
                                    <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
                                    <el-button link type="danger" @click="handleRemoveProduct(row)">删除</el-button>
                                </template>
                            </el-table-column>
                        </el-table>
                    </el-card>
                </section>

                <section v-if="activeMenu === 'categories' || activeMenu === 'settings'">
                    <el-card class="content-card" shadow="never">
                        <template #header>
                            <div class="section-head">
                                <div>
                                    <span>RESERVED</span>
                                    <h2>{{ pageTitle }}</h2>
                                </div>
                            </div>
                        </template>
                        <el-empty description="接口接入预留">
                            <el-text>等后端接口定下来，这里直接补列表、表单和请求方法。</el-text>
                        </el-empty>
                    </el-card>
                </section>
            </el-main>
        </el-container>

        <el-dialog v-model="editorVisible" :title="editing.id ? '编辑产品' : '新增产品'" width="760px">
            <el-form ref="productFormRef" :model="editing" :rules="productRules" label-position="top">
                <el-row :gutter="16">
                    <el-col :span="12">
                        <el-form-item label="产品编号" prop="productCode">
                            <el-input v-model.trim="editing.productCode"/>
                        </el-form-item>
                    </el-col>
                    <el-col :span="12">
                        <el-form-item label="产品名称" prop="productName">
                            <el-input v-model.trim="editing.productName"/>
                        </el-form-item>
                    </el-col>
                    <el-col :span="12">
                        <el-form-item label="产品类别" prop="categoryName">
                            <el-input v-model.trim="editing.categoryName"/>
                        </el-form-item>
                    </el-col>
                    <el-col :span="12">
                        <el-form-item label="规格">
                            <el-input v-model.trim="editing.specification"/>
                        </el-form-item>
                    </el-col>
                    <el-col :span="8">
                        <el-form-item label="单位">
                            <el-input v-model.trim="editing.unit"/>
                        </el-form-item>
                    </el-col>
                    <el-col :span="8">
                        <el-form-item label="单价">
                            <el-input-number v-model="editing.unitPrice" :min="0" :precision="2"
                                             controls-position="right"/>
                        </el-form-item>
                    </el-col>
                    <el-col :span="8">
                        <el-form-item label="排序">
                            <el-input-number v-model="editing.sortOrder" controls-position="right"/>
                        </el-form-item>
                    </el-col>
                    <el-col :span="12">
                        <el-form-item label="状态">
                            <el-radio-group v-model="editing.status">
                                <el-radio-button :label="1">上架</el-radio-button>
                                <el-radio-button :label="0">下架</el-radio-button>
                            </el-radio-group>
                        </el-form-item>
                    </el-col>
                    <el-col :span="24">
                        <el-form-item label="预览图路径">
                            <el-input v-model.trim="editing.previewImageUrl" placeholder="后续可接上传接口或静态资源路径"/>
                        </el-form-item>
                    </el-col>
                </el-row>
            </el-form>
            <template #footer>
                <el-button @click="closeEditor">取消</el-button>
                <el-button type="primary" @click="handleSaveProduct">保存</el-button>
            </template>
        </el-dialog>
    </el-container>
</template>
